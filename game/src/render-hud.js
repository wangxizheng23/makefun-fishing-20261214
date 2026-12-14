// High-contrast HUD, action meters, catch celebration, title/pause screens, log+album+shop panel, and dawn summary ledger.

import {
  CANVAS_HEIGHT, CANVAS_WIDTH, DEPTH_ZONES, SHOP_CATALOG,
  formatShiftClock, getTimePhase, getZoneById,
} from './config.js';
import { SWEET_SPOT_MAX, SWEET_SPOT_MIN } from './casting.js';
import {
  canAffordUpgrade, computeShiftGrade, getBestFishCatch,
  getCreelCapacity, getNextUpgradeTier, getUpgradeTier, isCreelFull,
} from './economy.js';
import { getBehaviorLabel } from './fight.js';
import { SPECIES, getSpeciesById } from './species.js';
import { getWeatherInfo } from './weather.js';
import { drawSpeciesFish } from './render-lake.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

export function renderHudAndOverlays(ctx, state) {
  const buttons = [];
  renderFloatingPopups(ctx, state.particles.popups);
  renderCelebrationBanners(ctx, state.particles.banners);

  if (state.screen === 'title') {
    renderTitleOverlay(ctx, state, buttons);
    return buttons;
  }

  if (state.screen !== 'dawn') {
    renderTopBar(ctx, state, buttons);
    renderDailyGoals(ctx, state);
    renderBottomBar(ctx, state, buttons);
  }

  if (state.screen === 'playing') {
    renderActionMeters(ctx, state, buttons);
    if (state.catchCard) renderCatchCelebrationCard(ctx, state, buttons);
  } else if (state.screen === 'paused') {
    renderPauseOverlay(ctx, state, buttons);
  } else if (state.screen === 'shop' || state.screen === 'log') {
    renderLedgerAndShopOverlay(ctx, state, buttons);
  } else if (state.screen === 'dawn') {
    renderDawnSummaryOverlay(ctx, state, buttons);
  }
  return buttons;
}

function panel(ctx, x, y, w, h, fill, border, lw = 1.6, r = 14) {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  if (lw > 0 && border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
  ctx.restore();
}

function fillRR(ctx, x, y, w, h, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 800, base = 'alphabetic', maxW = 0) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = base;
  if (maxW > 0) ctx.fillText(str, x, y, maxW);
  else ctx.fillText(str, x, y);
}

function bar(ctx, x, y, w, h, ratio, fill, r = h * 0.5, minW = 4) {
  fillRR(ctx, x, y, w, h, r, 'rgba(255,255,255,0.14)');
  fillRR(ctx, x, y, Math.max(minW, w * Math.max(0, Math.min(1, ratio))), h, r, fill);
}

function radialGlow(ctx, x, y, r0, r1, stops, rx = r1, ry = r1) {
  const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
  for (const [p, c] of stops) g.addColorStop(p, c);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function checkCircle(ctx, x, y, r, done, emptyBg, mark, markSize) {
  ctx.fillStyle = done ? '#56f2a6' : emptyBg;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  if (mark) text(ctx, mark, x, y + 1, markSize, done ? '#0b2920' : '#cddbf5', 'center', 900, 'middle');
}

function ctaButton(ctx, buttons, id, x, y, w, h, label, r, c1, stroke, size) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#ffe36b');
  g.addColorStop(1, c1);
  panel(ctx, x, y, w, h, g, stroke, 2, r);
  text(ctx, label, x + w * 0.5, y + h * 0.5 + 1, size, '#1a1428', 'center', 900, 'middle');
  buttons.push({ id, x, y, w, h });
}

function drawStars(ctx, x, y, count, size = 14) {
  ctx.save();
  ctx.font = `800 ${size}px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i < count ? '#ffd84d' : 'rgba(255,255,255,0.22)';
    ctx.fillText('★', x + i * size * 0.92, y);
  }
  ctx.restore();
}

function renderTopBar(ctx, state, buttons) {
  const { economy, combo, timeProgress, weather, elapsed, muted } = state;
  const phase = getTimePhase(timeProgress);
  const weatherInfo = getWeatherInfo(weather);
  const grade = computeShiftGrade(economy, combo.bestMultiplier);
  const creelCap = getCreelCapacity(economy);
  const creelFull = isCreelFull(economy);

  // 1. Extra-large catch count badge
  panel(ctx, 18, 14, 184, 78, 'rgba(10,17,42,0.88)', creelFull ? '#ff6457' : '#ffd84d', 2.2);
  ctx.save();
  text(ctx, creelFull ? 'CREEL FULL!' : 'CATCHES', 30, 32, 12, creelFull ? '#ff8b80' : '#9ed4ff');
  const countStr = String(economy.catches.length).padStart(2, '0');
  text(ctx, countStr, 28, 82, 48, '#ffffff', 'left', 900);
  text(ctx, `/${creelCap}`, 33 + ctx.measureText(countStr).width, 80, 20, creelFull ? '#ff7c70' : '#8cb8e8', 'left', 700);
  drawSpeciesFish(ctx, SPECIES[1], 166, 56, 0.42, -0.15, elapsed, {});
  ctx.restore();

  // 2. Extra-large day earnings badge
  panel(ctx, 212, 14, 242, 78, 'rgba(10,17,42,0.88)', '#ffb838', 2.2);
  ctx.save();
  text(ctx, 'DAY WORTH', 226, 32, 12, '#ffd980');
  text(ctx, `WALLET ${economy.coins}g`, 442, 32, 12, '#9ac0e8', 'right', 700);
  text(ctx, `${economy.dayEarnings.toLocaleString('en-US')}g`, 224, 82, 46, '#ffd84d', 'left', 900, 'alphabetic', 218);
  ctx.restore();

  // 3. Center clock + phase + weather + grade progress bar
  panel(ctx, 468, 14, 344, 78, 'rgba(10,17,42,0.86)', 'rgba(166,206,255,0.42)');
  ctx.save();
  text(ctx, formatShiftClock(timeProgress), 484, 46, 28, '#fff4cf', 'left', 900);
  text(ctx, phase.label, 574, 33, 12, '#ffbe6b');
  text(ctx, `● ${weatherInfo.label}`, 574, 49, 12, weatherInfo.color);

  fillRR(ctx, 722, 22, 78, 26, 8, 'rgba(255,255,255,0.12)');
  text(ctx, `${Object.keys(economy.speciesBest).length}/${SPECIES.length} ★`, 761, 40, 13, '#9af5df', 'center');

  const grad = ctx.createLinearGradient(484, 0, 764, 0);
  grad.addColorStop(0, '#f3a26b');
  grad.addColorStop(0.45, '#58e8ff');
  grad.addColorStop(1, '#ffd84d');
  bar(ctx, 484, 64, 280, 14, grade.progressToS, grad, 7, 12);

  fillRR(ctx, 772, 57, 28, 26, 7, grade.color);
  text(ctx, grade.grade, 786, 76, 17, '#12152b', 'center', 900);
  ctx.restore();

  // 4. Big combo flame counter
  renderComboFlameBadge(ctx, 826, 14, combo, elapsed);

  // 5. Action buttons & contextual hint pill
  const navs = [
    ['open_shop', '[B] SHOP', 966, 94, state.screen === 'shop', '#ffd84d'],
    ['open_log', '[L] LOG', 1066, 86, state.screen === 'log', '#64f0d0'],
    ['toggle_pause', '[P] ||', 1158, 50, state.screen === 'paused', '#9cc4ff'],
    ['toggle_mute', muted ? 'MUTE' : 'SFX', 1214, 50, false, muted ? '#ff7c70' : '#7ef2a6'],
  ];
  ctx.save();
  for (const [id, label, x, w, active, accent] of navs) {
    panel(ctx, x, 16, w, 36, active ? 'rgba(255,212,92,0.25)' : 'rgba(10,17,42,0.88)', active ? accent : 'rgba(180,210,255,0.4)', active ? 2.2 : 1.4, 10);
    text(ctx, label, x + w * 0.5, 35, 13, active ? '#fff8d4' : accent, 'center', 800, 'middle');
    buttons.push({ id, x, y: 16, w, h: 36 });
  }

  if (creelFull && state.screen === 'playing') {
    const canExpand = Boolean(getNextUpgradeTier(economy, 'creel'));
    panel(ctx, 966, 58, 298, 32, 'rgba(180,44,52,0.9)', '#ffd84d', 1.8, 10);
    text(ctx, canExpand ? 'CREEL FULL · UPGRADE [B] SHOP OR [P] END' : 'CREEL FULL (MAX) · CLICK TO FINISH SHIFT', 1115, 75, 12, '#fff5d1', 'center', 800, 'middle', 282);
    buttons.push({ id: canExpand ? 'open_shop' : 'end_shift_now', x: 966, y: 58, w: 298, h: 32 });
  } else {
    panel(ctx, 966, 58, 298, 32, 'rgba(10,17,42,0.72)', 'rgba(170,200,255,0.25)', 1, 10);
    const hint = state.fight && !state.fight.outcome
      ? 'HOLD CLICK/SPACE TO REEL · AVOID SNAP ZONE'
      : state.cast.stage === 'biting'
        ? 'BITE! CLICK OR PRESS SPACE NOW TO STRIKE!'
        : state.cast.stage === 'waiting'
          ? 'WATCH THE BOBBER · STRIKE ON THE PLUNGE'
          : 'HOLD CLICK/SPACE TO CAST · KEYS 1-3 ZONE';
    text(ctx, hint, 1115, 74, 11, '#c8deff', 'center', 700, 'middle', 282);
  }
  ctx.restore();
}

function renderComboFlameBadge(ctx, x, y, combo, elapsed) {
  const hot = combo.multiplier >= 2;
  const pulse = hot ? 1 + Math.sin(elapsed * 8) * 0.05 + combo.flamePulse * 0.12 : 1;
  panel(ctx, x, y, 128, 78, hot ? 'rgba(46,16,26,0.92)' : 'rgba(10,17,42,0.84)', combo.multiplier >= 4 ? '#ff5938' : hot ? '#ffaa33' : 'rgba(166,206,255,0.35)', hot ? 2.4 : 1.4);

  ctx.save();
  ctx.save();
  ctx.translate(x + 32, y + 55);
  ctx.scale(pulse, pulse);
  if (hot) {
    radialGlow(ctx, 0, -14, 4, 34, [[0, 'rgba(255,196,62,0.72)'], [1, 'rgba(255,70,30,0)']]);
  }
  ctx.fillStyle = hot ? (combo.multiplier >= 4 ? '#ff3c38' : '#ff7b29') : '#4d608a';
  ctx.beginPath();
  ctx.moveTo(0, 10);
  ctx.bezierCurveTo(-18, 6, -18, -14, -3, -28 - (hot ? Math.sin(elapsed * 14) * 3 : 0));
  ctx.bezierCurveTo(6, -18, 18, -10, 15, 2);
  ctx.bezierCurveTo(13, 9, 6, 11, 0, 10);
  ctx.fill();

  ctx.fillStyle = hot ? '#ffe56b' : '#8598bf';
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.bezierCurveTo(-9, 5, -9, -7, 0, -17);
  ctx.bezierCurveTo(9, -7, 9, 5, 0, 8);
  ctx.fill();
  ctx.restore();

  text(ctx, 'COMBO', x + 58, y + 27, 11, hot ? '#ffc470' : '#98b4dc');
  text(ctx, `x${combo.multiplier}`, x + 56, y + 75, 44, hot ? '#fff3a8' : '#b7cbe8', 'left', 900);
  ctx.restore();
}

function renderDailyGoals(ctx, state) {
  ctx.save();
  for (let i = 0; i < state.economy.goals.length; i++) {
    const g = state.economy.goals[i], y = 104 + i * 42;
    panel(ctx, 18, y, 224, 36, g.done ? 'rgba(18,64,52,0.86)' : 'rgba(10,17,42,0.78)', g.done ? '#56f2a6' : 'rgba(170,206,255,0.34)', g.done ? 1.8 : 1.2, 10);
    checkCircle(ctx, 36, y + 18, 9, g.done, 'rgba(255,255,255,0.14)', g.done ? '✓' : '', 13);
    text(ctx, g.label, 52, y + 16, 12, g.done ? '#d9ffea' : '#f2f7ff');
    text(ctx, g.done ? 'DONE' : `+${g.reward}g`, 232, y + 16, 11, '#ffd84d', 'right');
    bar(ctx, 52, y + 22, 178, 6, g.progress / Math.max(1, g.target), g.done ? '#56f2a6' : '#58c8ff', 3);
  }
  ctx.restore();
}

function renderBottomBar(ctx, state, buttons) {
  const { selectedZoneId, economy, cast, fight } = state;
  const locked = Boolean(fight && !fight.outcome) || cast.stage !== 'idle';
  const zy = CANVAS_HEIGHT - 68;

  ctx.save();
  for (let i = 0; i < DEPTH_ZONES.length; i++) {
    const z = DEPTH_ZONES[i], zx = 18 + i * 176, active = z.id === selectedZoneId;
    panel(ctx, zx, zy, 166, 54, active ? 'rgba(20,34,72,0.94)' : 'rgba(10,17,42,0.80)', active ? z.color : 'rgba(170,206,255,0.3)', active ? 2.4 : 1.2, 12);
    fillRR(ctx, zx + 10, zy + 11, 24, 24, 6, active ? z.color : 'rgba(255,255,255,0.16)');
    text(ctx, z.key, zx + 22, zy + 24, 14, active ? '#0d1530' : '#dce8ff', 'center', 900, 'middle');
    text(ctx, z.name, zx + 42, zy + 24, 13, active ? '#ffffff' : '#bfd4f5');
    text(ctx, `${z.depthLabel} · ${z.id === 'deep' ? 'RARE' : z.id === 'reeds' ? 'MID' : 'FAST'}`, zx + 42, zy + 42, 11, active ? z.color : '#89a4cc', 'left', 700);
    if (!locked) buttons.push({ id: `zone_${z.id}`, x: zx, y: zy, w: 166, h: 54 });
  }

  const recent = economy.catches.slice(-3).reverse();
  const logX = CANVAS_WIDTH - 378;
  panel(ctx, logX, zy, 360, 54, 'rgba(10,17,42,0.84)', 'rgba(255,214,112,0.35)', 1.4, 12);
  text(ctx, 'RECENT CATCHES', logX + 12, zy + 15, 10, '#9ec4f2');

  if (recent.length === 0) {
    text(ctx, 'Cast your line to log your first catch...', logX + 12, zy + 39, 13, 'rgba(210,228,255,0.65)', 'left', 700);
  } else {
    for (let i = 0; i < recent.length; i++) {
      const e = recent[i], rx = logX + 12 + i * 114;
      ctx.fillStyle = getSpeciesById(e.speciesId).bodyColor;
      ctx.beginPath();
      ctx.arc(rx + 6, zy + 34, 5, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, e.name.split(' ')[1] || e.name, rx + 15, zy + 32, 11, '#ffffff');
      text(ctx, `+${e.value}g`, rx + 15, zy + 45, 11, '#ffd84d');
    }
  }
  ctx.restore();
}

function renderActionMeters(ctx, state, buttons) {
  const { cast, fight, lineTier, elapsed } = state;

  if (cast.stage === 'charging') {
    const mx = 278, my = 212, mw = 32, mh = 220;
    panel(ctx, mx - 14, my - 34, mw + 96, mh + 50, 'rgba(10,17,42,0.88)', '#ffd84d', 2);
    ctx.save();
    text(ctx, 'CAST POWER', mx - 4, my - 12, 13, '#ffd84d', 'left', 900);
    fillRR(ctx, mx, my, mw, mh, 10, 'rgba(255,255,255,0.14)');
    const sweetTop = my + mh * (1 - SWEET_SPOT_MAX);
    ctx.fillStyle = 'rgba(255,216,77,0.88)';
    ctx.fillRect(mx - 2, sweetTop, mw + 4, mh * (SWEET_SPOT_MAX - SWEET_SPOT_MIN));

    const fillH = mh * cast.power;
    const fg = ctx.createLinearGradient(0, my + mh, 0, my);
    fg.addColorStop(0, '#4be0c0');
    fg.addColorStop(0.7, '#ffd84d');
    fg.addColorStop(1, '#ff5c4d');
    fillRR(ctx, mx + 4, my + mh - fillH, mw - 8, fillH, 6, fg);

    const py = my + mh - fillH;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(mx + mw + 4, py);
    ctx.lineTo(mx + mw + 16, py - 7);
    ctx.lineTo(mx + mw + 16, py + 7);
    ctx.fill();
    text(ctx, 'GOLD', mx + mw + 14, sweetTop + 12, 11, '#ffe57f');
    text(ctx, 'SWEET', mx + mw + 14, sweetTop + 25, 11, '#ffe57f');
    ctx.restore();
  }

  if (cast.stage === 'biting') {
    const bw = 380, bh = 74, bx = (CANVAS_WIDTH - bw) * 0.5, by = 114;
    panel(ctx, bx, by, bw, bh, 'rgba(32,16,38,0.92)', `rgba(255,216,77,${(0.8 + Math.sin(elapsed * 18) * 0.2).toFixed(2)})`, 2.8, 16);
    ctx.save();
    text(ctx, 'BITE! STRIKE NOW! [SPACE / CLICK]', bx + bw * 0.5, by + 30, 22, '#ffd84d', 'center', 900);
    const tx = bx + 24, ty = by + 44, tw = bw - 48, th = 16;
    fillRR(ctx, tx, ty, tw, th, 8, 'rgba(255,255,255,0.16)');
    fillRR(ctx, tx + (cast.perfectStart / cast.biteDuration) * tw, ty, ((cast.perfectEnd - cast.perfectStart) / cast.biteDuration) * tw, th, 6, '#ffd84d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(tx + Math.min(1, cast.biteElapsed / cast.biteDuration) * tw - 3, ty - 4, 6, th + 8);
    ctx.restore();
  }

  if (fight && !fight.outcome) renderFightPanel(ctx, fight, lineTier, elapsed);

  if (cast.stage === 'idle' && !fight && !state.catchCard && !isCreelFull(state.economy)) {
    const z = getZoneById(state.selectedZoneId), cx = 290, cy = CANVAS_HEIGHT - 134, cw = 266, ch = 46;
    panel(ctx, cx, cy, cw, ch, 'rgba(14,24,56,0.86)', z.color, 2);
    ctx.save();
    text(ctx, `HOLD CLICK / SPACE · CAST ${z.name}`, cx + cw * 0.5, cy + ch * 0.5 + 1, 16, '#fff5cc', 'center', 900, 'middle');
    ctx.restore();
    buttons.push({ id: 'cast_button', x: cx, y: cy, w: cw, h: ch });
  }
}

function renderFightPanel(ctx, fight, lineTier, elapsed) {
  const pw = 540, ph = 122, px = (CANVAS_WIDTH - pw) * 0.5, py = 104;
  const inSnap = fight.tension >= lineTier.snapStart;
  const badge = getBehaviorLabel(fight.behavior);

  panel(ctx, px, py, pw, ph, inSnap ? 'rgba(48,12,24,0.93)' : 'rgba(10,17,42,0.90)', inSnap ? '#ff4646' : '#ffd84d', inSnap ? 3 : 2, 16);
  ctx.save();
  const title = fight.species.name.toUpperCase();
  text(ctx, title, px + 20, py + 30, 20, '#ffffff', 'left', 900);
  drawStars(ctx, px + 30 + ctx.measureText(title).width, py + 24, fight.species.rarity, 14);

  panel(ctx, px + pw - 216, py + 11, 198, 28, `${badge.color}28`, badge.color, 1.6, 9);
  text(ctx, badge.text, px + pw - 117, py + 26, 12, badge.color, 'center', 900, 'middle');

  const tx = px + 20, ty = py + 52, tw = pw - 40, th = 26, snapFrac = lineTier.snapStart / 100;
  const trackGrad = ctx.createLinearGradient(tx, 0, tx + tw * snapFrac, 0);
  trackGrad.addColorStop(0, '#28b88a');
  trackGrad.addColorStop(0.65, '#f2c144');
  trackGrad.addColorStop(1, '#ff7b36');
  fillRR(ctx, tx, ty, tw, th, 8, 'rgba(255,255,255,0.14)');

  const snapX = tx + tw * snapFrac;
  fillRR(ctx, snapX, ty, tw * (1 - snapFrac), th, [0, 8, 8, 0],
    inSnap ? `rgba(255,48,56,${(0.72 + Math.sin(elapsed * 20) * 0.2).toFixed(2)})` : 'rgba(255,52,62,0.42)');
  fillRR(ctx, tx, ty + 3, Math.max(6, tw * (fight.tension / 100)), th - 6, 6, inSnap ? '#ff3842' : trackGrad);

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(snapX, ty - 3);
  ctx.lineTo(snapX, ty + th + 3);
  ctx.stroke();

  const needleX = tx + tw * (fight.tension / 100);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(needleX, ty - 6);
  ctx.lineTo(needleX - 6, ty - 14);
  ctx.lineTo(needleX + 6, ty - 14);
  ctx.fill();

  text(ctx, `TENSION ${Math.round(fight.tension)}%`, tx + 10, ty + th * 0.5 + 1, 14, '#ffffff', 'left', 900, 'middle');
  text(ctx, 'SNAP ZONE', tx + tw - 8, ty + th * 0.5 + 1, 14, '#fff2f2', 'right', 900, 'middle');

  const dy = py + 94;
  bar(ctx, tx, dy, tw - 175, 14, 1 - fight.distance / Math.max(1, fight.startDistance), '#5ee8ff', 7, 10);
  text(ctx, inSnap ? `LINE STRESS ${Math.round(fight.snapDamage)}% · RELEASE!` : `LINE LEFT: ${Math.max(1, Math.round(fight.distance))}m`, tx + tw, dy + 11, 13, inSnap ? '#ff6b6b' : '#bce6ff', 'right');
  ctx.restore();
}

function renderCatchCelebrationCard(ctx, state, buttons) {
  const card = state.catchCard, sp = getSpeciesById(card.entry.speciesId);
  const cw = 480, ch = 266, cx = (CANVAS_WIDTH - cw) * 0.5, cy = (CANVAS_HEIGHT - ch) * 0.5 - 12;

  panel(ctx, cx, cy, cw, ch, 'rgba(11,18,46,0.94)', sp.legendary ? '#ffe05c' : '#58e8ff', 3, 20);
  ctx.save();
  const tag = sp.legendary ? '★ LEGENDARY CATCH! ★' : card.isNewSpecies ? 'NEW SPECIES LOGGED!' : card.entry.trophy ? 'TROPHY WEIGHT CATCH!' : 'FISH LANDED!';
  text(ctx, tag, cx + cw * 0.5, cy + 30, 14, sp.legendary ? '#ffe05c' : '#64f0d0', 'center', 900);

  radialGlow(ctx, cx + cw * 0.5, cy + 104, 10, 130, [
    [0, sp.legendary ? 'rgba(255,214,82,0.36)' : 'rgba(84,224,255,0.25)'], [1, 'rgba(0,0,0,0)'],
  ], 150, 62);

  drawSpeciesFish(ctx, sp, cx + cw * 0.5, cy + 104, 1.55, -0.05, state.elapsed, { dramaticGlow: true });
  text(ctx, sp.name, cx + cw * 0.5, cy + 186, 30, '#ffffff', 'center', 900);
  drawStars(ctx, cx + cw * 0.5 - 42, cy + 208, sp.rarity, 18);

  text(ctx, `${card.entry.weight.toFixed(1)} kg`, cx + 34, cy + 244, 24, '#9ce6ff', 'left', 900);
  text(ctx, `+${card.value}g`, cx + cw - 34, cy + 244, 24, '#ffd84d', 'right', 900);

  const bonuses = [];
  if (card.entry.perfectStrike) bonuses.push('PERFECT STRIKE +35%');
  if (card.entry.comboMultiplier >= 2) bonuses.push(`COMBO x${card.entry.comboMultiplier}`);
  text(ctx, bonuses.join(' · ') || 'CLICK OR PRESS SPACE TO CONTINUE', cx + cw * 0.5, cy + 244, 12, '#ffb85c', 'center');
  ctx.restore();
  buttons.push({ id: 'dismiss_catch', x: cx, y: cy, w: cw, h: ch });
}

function renderTitleOverlay(ctx, state, buttons) {
  ctx.save();
  const g = ctx.createRadialGradient(CANVAS_WIDTH * 0.5, CANVAS_HEIGHT * 0.48, 120, CANVAS_WIDTH * 0.5, CANVAS_HEIGHT * 0.48, 720);
  g.addColorStop(0, 'rgba(10,14,38,0.36)');
  g.addColorStop(1, 'rgba(8,10,28,0.72)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  const pw = 660, ph = 420, px = (CANVAS_WIDTH - pw) * 0.5, py = (CANVAS_HEIGHT - ph) * 0.5 - 10;
  panel(ctx, px, py, pw, ph, 'rgba(11,17,44,0.84)', '#ffd84d', 2.6, 24);
  drawSpeciesFish(ctx, SPECIES[11], px + pw * 0.5, py + 76, 1.32, -0.1, state.elapsed, { dramaticGlow: true });
  text(ctx, 'GILDED TIDE', px + pw * 0.5, py + 168, 66, '#ffd84d', 'center', 900);
  text(ctx, 'One Golden Dusk-to-Dawn Shift · 12 Original Species · Dynamic Weather & Tackle Shop', px + pw * 0.5, py + 198, 17, '#d8e8ff', 'center', 700);

  const steps = [
    ['1. CAST & TARGET', 'Keys 1-3 choose depth. Hold Click/Space and release on the gold sweet spot.'],
    ['2. PERFECT STRIKE', 'Strike when the bobber plunges! Hit the gold window for +35% value & combo heat.'],
    ['3. REEL & UPGRADE', 'Hold/release to fight without hitting RED SNAP ZONE. Spend coins in [B] Shop!'],
  ];
  for (let i = 0; i < steps.length; i++) {
    const sx = px + 26 + i * 206, sy = py + 220;
    panel(ctx, sx, sy, 196, 102, 'rgba(22,34,74,0.82)', 'rgba(255,214,112,0.32)', 1.2);
    text(ctx, steps[i][0], sx + 12, sy + 24, 13, '#ffd84d', 'left', 900);
    ctx.font = `600 12px ${FONT}`;
    ctx.fillStyle = '#d4e4ff';
    ctx.textAlign = 'left';
    wrapText(ctx, steps[i][1], sx + 12, sy + 45, 172, 16);
  }
  ctaButton(ctx, buttons, 'start_game', px + (pw - 280) * 0.5, py + 342, 280, 58, 'START SHIFT [SPACE]', 16, '#f59e2d', '#fff8cf', 24);
  ctx.restore();
}

function renderPauseOverlay(ctx, state, buttons) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,10,28,0.68)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const pw = 460, ph = 330, px = (CANVAS_WIDTH - pw) * 0.5, py = (CANVAS_HEIGHT - ph) * 0.5;
  panel(ctx, px, py, pw, ph, 'rgba(11,18,46,0.94)', '#ffd84d', 2.2, 20);
  text(ctx, 'SHIFT PAUSED', px + pw * 0.5, py + 54, 34, '#ffd84d', 'center', 900);
  text(ctx, 'Click/SPACE: Cast · Strike · Reel | 1/2/3: Zone | B: Shop | L: Log | M: Mute | R: Restart', px + pw * 0.5, py + 84, 13, '#c4daf7', 'center', 600, 'alphabetic', pw - 28);

  const items = [
    ['resume_game', 'RESUME SHIFT [P / ESC]', '#ffd84d', '#161428'],
    ['toggle_mute', state.muted ? 'UNMUTE AUDIO [M]' : 'MUTE AUDIO [M]', '#3b5896', '#ffffff'],
    ['end_shift_now', 'FINISH SHIFT & VIEW DAWN LEDGER', '#356a62', '#e8fff5'],
    ['restart_game', 'RESTART NEW DAY [R]', '#7a2c3c', '#ffe8ec'],
  ];
  for (let i = 0; i < items.length; i++) {
    const [id, label, color, fg] = items[i], bx = px + 46, by = py + 108 + i * 52, bw = pw - 92;
    fillRR(ctx, bx, by, bw, 42, 11, color);
    text(ctx, label, bx + bw * 0.5, by + 22, 15, fg, 'center', 800, 'middle');
    buttons.push({ id, x: bx, y: by, w: bw, h: 42 });
  }
  ctx.restore();
}

function renderLedgerAndShopOverlay(ctx, state, buttons) {
  const { economy, elapsed, screen } = state;
  ctx.save();
  ctx.fillStyle = 'rgba(6,11,30,0.54)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  const px = 44, py = 98, pw = CANVAS_WIDTH - 88, ph = CANVAS_HEIGHT - 122;
  panel(ctx, px, py, pw, ph, 'rgba(11,18,44,0.93)', '#ffd84d', 2.4, 20);
  text(ctx, 'CATCH LOG · SPECIES ALBUM · TACKLE SHOP', px + 24, py + 40, 28, '#ffd84d', 'left', 900);

  panel(ctx, px + pw - 492, py + 12, 372, 42, 'rgba(28,42,86,0.92)', '#ffd84d', 1.8, 12);
  text(ctx, `DAY WORTH: ${economy.dayEarnings.toLocaleString('en-US')}g`, px + pw - 476, py + 40, 20, '#ffd84d', 'left', 900);
  text(ctx, `WALLET ${economy.coins}g`, px + pw - 134, py + 39, 15, '#7cf5d2', 'right');

  const closeX = px + pw - 108, closeY = py + 14;
  panel(ctx, closeX, closeY, 88, 38, 'rgba(255,102,88,0.88)', '#ffd4cc', 1.5, 10);
  text(ctx, 'CLOSE [X]', closeX + 44, closeY + 20, 14, '#ffffff', 'center', 900, 'middle');
  buttons.push({ id: 'close_overlay', x: closeX, y: closeY, w: 88, h: 38 });

  // Left: Species Album (4x3) + Catch Log
  const leftX = px + 22, leftY = py + 64, leftW = 720;
  text(ctx, `SPECIES COLLECTION ALBUM (${Object.keys(economy.speciesBest).length}/${SPECIES.length} DISCOVERED)`, leftX, leftY + 12, 14, screen === 'log' ? '#64f0d0' : '#a8c8f5');

  const cardW = 172, cardH = 106;
  for (let i = 0; i < SPECIES.length; i++) {
    const sp = SPECIES[i], cx = leftX + (i % 4) * 182, cy = leftY + 20 + Math.floor(i / 4) * 114;
    const best = economy.speciesBest[sp.id], caught = Boolean(best);
    panel(ctx, cx, cy, cardW, cardH, caught ? 'rgba(20,36,76,0.92)' : 'rgba(12,18,38,0.78)', caught ? (sp.legendary ? '#ffe05c' : 'rgba(104,240,210,0.65)') : 'rgba(120,150,200,0.25)', caught ? 1.8 : 1, 12);
    drawSpeciesFish(ctx, sp, cx + 86, cy + 41, 0.70, -0.04, elapsed, { silhouette: !caught, dramaticGlow: caught && Boolean(sp.glowColor) });
    text(ctx, caught ? sp.name : '??? (UNCAUGHT)', cx + 10, cy + 79, 13, caught ? '#ffffff' : '#6c82ad');
    if (caught) {
      drawStars(ctx, cx + 10, cy + 95, sp.rarity, 11);
      text(ctx, `${best.maxWeight.toFixed(1)}kg · x${best.count}`, cx + cardW - 10, cy + 98, 11, '#ffd84d', 'right');
    } else {
      text(ctx, `Zone: ${getZoneById(sp.zone).name}`, cx + 10, cy + 97, 11, '#738bb8', 'left', 700);
    }
  }

  const logY = leftY + 368;
  panel(ctx, leftX, logY, leftW, 142, 'rgba(14,24,54,0.88)', 'rgba(166,206,255,0.32)', 1.2, 12);
  text(ctx, `SHIFT CATCH LOG (${economy.catches.length} LANDED)`, leftX + 14, logY + 22, 13, '#ffd84d');
  const logItems = economy.catches.slice(-5).reverse();
  if (logItems.length === 0) {
    text(ctx, 'No fish landed yet this shift. Cast into the lake to start filling your creel!', leftX + 14, logY + 54, 13, '#8da8d4', 'left', 600);
  } else {
    for (let i = 0; i < logItems.length; i++) {
      const c = logItems[i], ry = logY + 42 + i * 20;
      text(ctx, c.timeClock, leftX + 14, ry, 12, '#89a8d6', 'left', 700);
      text(ctx, c.name, leftX + 64, ry, 13, c.legendary ? '#ffe05c' : '#ffffff');
      text(ctx, `${c.weight.toFixed(1)} kg`, leftX + 240, ry, 12, '#9fe3ff', 'left', 700);
      text(ctx, `${c.perfectStrike ? 'PERFECT · ' : ''}x${c.comboMultiplier}`, leftX + 332, ry, 12, '#ffb85c', 'left', 700);
      text(ctx, `+${c.value}g`, leftX + leftW - 16, ry, 13, '#ffd84d', 'right', 900);
    }
  }

  // Right: Tackle Shop
  const shopX = leftX + leftW + 22, shopW = pw - leftW - 66;
  text(ctx, 'DOCKSIDE TACKLE SHOP (SPEND COINS)', shopX, leftY + 12, 14, screen === 'shop' ? '#ffd84d' : '#ffcf78');

  const cats = ['bait', 'line', 'lantern', 'creel'];
  for (let i = 0; i < cats.length; i++) {
    const cat = cats[i], cur = getUpgradeTier(economy, cat), next = getNextUpgradeTier(economy, cat);
    const ok = canAffordUpgrade(economy, cat), cy = leftY + 22 + i * 124;
    panel(ctx, shopX, cy, shopW, 114, ok ? 'rgba(26,44,86,0.94)' : 'rgba(14,22,50,0.88)', ok ? '#ffd84d' : 'rgba(160,194,245,0.34)', ok ? 2 : 1.2);
    text(ctx, SHOP_CATALOG[cat].name, shopX + 14, cy + 25, 15, '#ffffff', 'left', 900);
    for (let lv = 1; lv <= 4; lv++) {
      fillRR(ctx, shopX + shopW - 84 + (lv - 1) * 18, cy + 13, 13, 10, 3, lv <= cur.level ? '#ffd84d' : 'rgba(255,255,255,0.16)');
    }
    text(ctx, `Equipped: Lv.${cur.level} ${cur.label}`, shopX + 14, cy + 45, 12, '#7ce8c8', 'left', 700);

    if (next) {
      text(ctx, `Next: ${next.label} — ${next.desc}`, shopX + 14, cy + 65, 12, '#d4e4ff', 'left', 700);
      const bx = shopX + 14, by = cy + 75, bw = shopW - 28;
      fillRR(ctx, bx, by, bw, 30, 8, ok ? '#ffd84d' : 'rgba(255,255,255,0.12)');
      text(ctx, ok ? `BUY ${next.label.toUpperCase()} · ${next.cost}g` : `NEED ${next.cost}g (HAVE ${economy.coins}g)`, bx + bw * 0.5, by + 16, 13, ok ? '#18142b' : '#8da3cc', 'center', 900, 'middle');
      buttons.push({ id: `buy_${cat}`, x: bx, y: by, w: bw, h: 30 });
    } else {
      text(ctx, '★ MAX TIER EQUIPPED', shopX + 14, cy + 88, 13, '#56f2a6');
    }
  }
  ctx.restore();
}

function renderDawnSummaryOverlay(ctx, state, buttons) {
  const { economy, combo, elapsed } = state;
  const grade = computeShiftGrade(economy, combo.bestMultiplier);
  const bestCatch = getBestFishCatch(economy);

  ctx.save();
  ctx.fillStyle = 'rgba(12,14,34,0.44)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  const px = 112, py = 54, pw = CANVAS_WIDTH - 224, ph = CANVAS_HEIGHT - 108;
  panel(ctx, px, py, pw, ph, 'rgba(13,19,46,0.91)', grade.color, 3, 24);
  text(ctx, '05:30 SUNRISE · SHIFT COMPLETE', px + pw * 0.5, py + 34, 15, '#ffbe70', 'center', 900);
  text(ctx, 'DAWN LEDGER', px + pw * 0.5, py + 78, 42, '#fff5d1', 'center', 900);

  // Left: Giant Grade Medal
  const medalX = px + 165, medalY = py + 230;
  radialGlow(ctx, medalX, medalY, 18, 132, [[0, `${grade.color}aa`], [0.55, `${grade.color}33`], [1, 'rgba(0,0,0,0)']]);
  ctx.fillStyle = 'rgba(20,28,66,0.95)';
  ctx.strokeStyle = grade.color;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(medalX, medalY, 92, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  text(ctx, grade.grade, medalX, medalY + 6, 124, grade.color, 'center', 900, 'middle');
  text(ctx, grade.label, medalX, py + 350, 15, '#fff4cf', 'center', 900);
  text(ctx, `SHIFT SCORE: ${grade.score.toLocaleString('en-US')}`, medalX, py + 372, 13, '#9ec2eb', 'center', 700);

  if (economy.bestDay) {
    panel(ctx, px + 36, py + 392, 260, 56, economy.newBestDay ? 'rgba(66,48,18,0.9)' : 'rgba(20,30,64,0.85)', economy.newBestDay ? '#ffd84d' : 'rgba(160,198,255,0.34)', 1.6, 12);
    text(ctx, economy.newBestDay ? '★ NEW PERSONAL BEST DAY! ★' : 'PERSONAL BEST DAY RECORD', medalX, py + 414, 12, economy.newBestDay ? '#ffe05c' : '#9ac4f5', 'center', 900);
    text(ctx, `Grade ${economy.bestDay.grade} · ${economy.bestDay.dayEarnings.toLocaleString('en-US')}g · ${economy.bestDay.catches} fish`, medalX, py + 436, 15, '#ffffff', 'center');
  }

  // Right-Top: 4 Stat Boxes
  const rightX = px + 334;
  const stats = [
    ['TOTAL CAUGHT', `${economy.catches.length}`, '#ffffff'],
    ['DAY EARNINGS', `${economy.dayEarnings.toLocaleString('en-US')}g`, '#ffd84d'],
    ['BEST COMBO', `x${combo.bestMultiplier}`, '#ff8a4d'],
    ['SPECIES LOGGED', `${grade.uniqueSpecies}/${SPECIES.length}`, '#64f0d0'],
  ];
  for (let i = 0; i < stats.length; i++) {
    const sx = rightX + i * 176, sy = py + 104;
    panel(ctx, sx, sy, 164, 88, 'rgba(20,32,72,0.9)', 'rgba(176,212,255,0.35)', 1.4);
    text(ctx, stats[i][0], sx + 82, sy + 26, 12, '#9ec4f2', 'center');
    text(ctx, stats[i][1], sx + 82, sy + 68, 32, stats[i][2], 'center', 900, 'alphabetic', 150);
  }

  // Right-Middle: Best Fish Spotlight
  const spotY = py + 208;
  panel(ctx, rightX, spotY, 416, 240, 'rgba(18,30,68,0.92)', '#ffd84d', 2, 16);
  text(ctx, 'BEST FISH SPOTLIGHT', rightX + 18, spotY + 26, 13, '#ffd84d', 'left', 900);
  if (bestCatch) {
    const sp = getSpeciesById(bestCatch.speciesId);
    drawSpeciesFish(ctx, sp, rightX + 208, spotY + 114, 1.48, -0.06, elapsed, { dramaticGlow: true });
    text(ctx, sp.name, rightX + 208, spotY + 188, 26, '#ffffff', 'center', 900);
    drawStars(ctx, rightX + 168, spotY + 208, sp.rarity, 16);
    text(ctx, `${bestCatch.weight.toFixed(1)} kg  ·  +${bestCatch.value}g`, rightX + 208, spotY + 230, 16, '#9fe3ff', 'center');
  } else {
    text(ctx, 'No fish landed this shift', rightX + 208, spotY + 130, 16, '#9cb4de', 'center', 700);
  }

  // Far-Right: Daily Goals Checklist
  const goalX = rightX + 432;
  panel(ctx, goalX, spotY, 260, 240, 'rgba(18,30,68,0.92)', 'rgba(100,240,200,0.45)', 1.6, 16);
  text(ctx, `DAILY GOALS (${grade.goalsDone}/3)`, goalX + 16, spotY + 28, 13, '#64f0d0', 'left', 900);
  for (let i = 0; i < economy.goals.length; i++) {
    const g = economy.goals[i], gy = spotY + 48 + i * 62;
    panel(ctx, goalX + 14, gy, 232, 52, g.done ? 'rgba(22,72,56,0.9)' : 'rgba(26,32,62,0.8)', g.done ? '#56f2a6' : 'rgba(150,175,220,0.3)', 1.4, 10);
    checkCircle(ctx, goalX + 34, gy + 26, 11, g.done, '#586e9c', g.done ? '✓' : '·', 14);
    text(ctx, g.label, goalX + 54, gy + 23, 13, g.done ? '#e2fff0' : '#c8d7f5');
    text(ctx, g.done ? `COMPLETED · +${g.reward}g` : `Progress: ${g.progress}/${g.target}`, goalX + 54, gy + 41, 11, g.done ? '#ffd84d' : '#8ea7d1', 'left', 700);
  }

  ctaButton(ctx, buttons, 'restart_game', px + (pw - 310) * 0.5, py + ph - 72, 310, 56, 'START NEW DAY [R]', 15, '#f59829', '#fff9d6', 22);
  ctx.restore();
}

function renderFloatingPopups(ctx, popups) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(10,14,34,0.9)';
  for (const p of popups) {
    ctx.globalAlpha = Math.min(1, (p.life / p.maxLife) * 1.6);
    const drawOutlined = (str, y, size, weight, lw, col) => {
      ctx.font = `${weight} ${Math.round(size * p.scale)}px ${FONT}`;
      ctx.lineWidth = lw;
      ctx.strokeText(str, p.x, y);
      ctx.fillStyle = col;
      ctx.fillText(str, p.x, y);
    };
    drawOutlined(p.text, p.y, 28, 900, 5, p.color);
    if (p.subtext) drawOutlined(p.subtext, p.y + 20, 14, 800, 3, '#ffffff');
  }
  ctx.restore();
}

function renderCelebrationBanners(ctx, banners) {
  if (banners.length === 0) return;
  const b = banners[banners.length - 1], bw = 420, bx = (CANVAS_WIDTH - bw) * 0.5;
  ctx.save();
  ctx.globalAlpha = Math.min(1, b.life * 2.2);
  panel(ctx, bx, 236, bw, 52, 'rgba(18,22,54,0.92)', b.accentColor, 2.4);
  text(ctx, b.title, bx + bw * 0.5, 260, 20, b.accentColor, 'center', 900);
  if (b.subtitle) text(ctx, b.subtitle, bx + bw * 0.5, 278, 12, '#eef6ff', 'center', 700, 'alphabetic', bw - 24);
  ctx.restore();
}

function wrapText(ctx, str, x, y, maxW, lh) {
  let line = '', cy = y;
  for (const w of str.split(' ')) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, cy);
      line = w;
      cy += lh;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, cy);
}
