// Procedural twilight-to-aurora-to-dawn sky, celestial bodies, stars, aurora ribbons, and mountain silhouettes.

import { CANVAS_WIDTH, HORIZON_Y } from './config.js';

const SKY_KEYS = [
  { t: 0.0, top: [34, 22, 88], mid: [178, 48, 122], low: [255, 114, 68], horiz: [255, 212, 102], waterTop: [96, 44, 104], waterBot: [24, 24, 66] },
  { t: 0.25, top: [22, 18, 72], mid: [108, 40, 126], low: [224, 92, 112], horiz: [255, 166, 98], waterTop: [62, 34, 96], waterBot: [16, 20, 56] },
  { t: 0.50, top: [8, 14, 48], mid: [18, 36, 94], low: [28, 66, 122], horiz: [42, 104, 146], waterTop: [16, 46, 88], waterBot: [8, 18, 44] },
  { t: 0.78, top: [12, 20, 62], mid: [34, 46, 110], low: [76, 66, 134], horiz: [148, 96, 138], waterTop: [34, 46, 96], waterBot: [12, 22, 52] },
  { t: 1.0, top: [46, 66, 148], mid: [204, 86, 136], low: [255, 146, 96], horiz: [255, 226, 126], waterTop: [146, 86, 126], waterBot: [36, 44, 94] },
];

// Deterministic star coordinates (no Math.random at render time)
const STARS = Array.from({ length: 84 }, (_, i) => {
  const hash1 = Math.sin(i * 127.1 + 31.7) * 43758.5453;
  const hash2 = Math.sin(i * 269.5 + 18.3) * 43758.5453;
  const hash3 = Math.sin(i * 419.2 + 91.1) * 43758.5453;
  return {
    x: (hash1 - Math.floor(hash1)) * CANVAS_WIDTH,
    y: (hash2 - Math.floor(hash2)) * (HORIZON_Y - 34),
    size: 0.8 + (hash3 - Math.floor(hash3)) * 1.9,
    phase: i * 1.37,
  };
});

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpRgb(c1, c2, t) {
  return [
    Math.round(lerp(c1[0], c2[0], t)),
    Math.round(lerp(c1[1], c2[1], t)),
    Math.round(lerp(c1[2], c2[2], t)),
  ];
}

export function rgbCss(c, alpha = 1) {
  return alpha >= 1 ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${alpha})`;
}

export function sampleSkyPalette(progress) {
  const t = Math.max(0, Math.min(1, progress));
  let a = SKY_KEYS[0];
  let b = SKY_KEYS[SKY_KEYS.length - 1];
  for (let i = 0; i < SKY_KEYS.length - 1; i++) {
    if (t >= SKY_KEYS[i].t && t <= SKY_KEYS[i + 1].t) {
      a = SKY_KEYS[i];
      b = SKY_KEYS[i + 1];
      break;
    }
  }
  const span = Math.max(0.0001, b.t - a.t);
  const f = (t - a.t) / span;
  return {
    top: lerpRgb(a.top, b.top, f),
    mid: lerpRgb(a.mid, b.mid, f),
    low: lerpRgb(a.low, b.low, f),
    horiz: lerpRgb(a.horiz, b.horiz, f),
    waterTop: lerpRgb(a.waterTop, b.waterTop, f),
    waterBot: lerpRgb(a.waterBot, b.waterBot, f),
  };
}

export function getCelestialAnchor(progress) {
  // Dusk sun sets at x~860, night moon arcs at x~880, dawn sun rises at x~900
  if (progress < 0.34) {
    const f = progress / 0.34;
    return { kind: 'sun', x: 855 + f * 35, y: 178 + f * 96, radius: 52, glow: 1 - f * 0.35 };
  }
  if (progress > 0.78) {
    const f = (progress - 0.78) / 0.22;
    return { kind: 'sunrise', x: 895 - f * 30, y: 268 - f * 72, radius: 56, glow: 0.45 + f * 0.55 };
  }
  const f = (progress - 0.34) / 0.44;
  return { kind: 'moon', x: 820 + f * 120, y: 132 - Math.sin(f * Math.PI) * 34, radius: 28, glow: 0.9 };
}

export function renderSky(ctx, { timeProgress, elapsed, weather }) {
  const pal = sampleSkyPalette(timeProgress);
  const skyGrad = ctx.createLinearGradient(0, 0, 0, HORIZON_Y);
  skyGrad.addColorStop(0, rgbCss(pal.top));
  skyGrad.addColorStop(0.42, rgbCss(pal.mid));
  skyGrad.addColorStop(0.76, rgbCss(pal.low));
  skyGrad.addColorStop(1, rgbCss(pal.horiz));
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, CANVAS_WIDTH, HORIZON_Y + 4);

  // Subtle horizon glow bloom
  const celestial = getCelestialAnchor(timeProgress);
  const bloomColor = celestial.kind === 'moon' ? 'rgba(120, 224, 255, 0.26)' : 'rgba(255, 212, 110, 0.46)';
  const bloom = ctx.createRadialGradient(celestial.x, Math.min(HORIZON_Y, celestial.y + 18), 12, celestial.x, HORIZON_Y - 12, 360);
  bloom.addColorStop(0, bloomColor);
  bloom.addColorStop(1, 'rgba(255, 190, 90, 0)');
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, CANVAS_WIDTH, HORIZON_Y + 2);

  // Twinkling stars (strongest during twilight & night)
  const nightVis = timeProgress < 0.22
    ? 0.22 + timeProgress * 1.4
    : timeProgress < 0.82
      ? 0.96
      : Math.max(0.12, 1 - (timeProgress - 0.82) * 4.5);

  if (nightVis > 0.08) {
    for (const s of STARS) {
      const twinkle = 0.55 + 0.45 * Math.sin(elapsed * 2.4 + s.phase);
      const alpha = nightVis * twinkle * (1 - s.y / HORIZON_Y * 0.55);
      ctx.fillStyle = `rgba(245, 250, 255, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Undulating Aurora Borealis ribbons at night / during Aurora weather
  if (weather.auroraStrength > 0.04) {
    renderAuroraRibbons(ctx, elapsed, weather.auroraStrength);
  }

  // Sun or Crescent Moon
  renderCelestialBody(ctx, celestial, elapsed);

  // Soft lit clouds
  renderClouds(ctx, elapsed, pal, timeProgress);

  // Distant mountain ranges & pine silhouettes framing the lake
  renderMountains(ctx, pal, timeProgress, weather.auroraStrength);

  return { pal, celestial };
}

function renderAuroraRibbons(ctx, elapsed, strength) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  const ribbons = [
    {
      baseY: 102, amp: 26, freq: 0.0052, speed: 0.7,
      edge: 'rgba(84, 255, 208, 0.72)',
      colors: ['rgba(52, 255, 186, 0)', 'rgba(56, 255, 198, 0.74)', 'rgba(84, 224, 255, 0.34)', 'rgba(180, 74, 255, 0)'],
    },
    {
      baseY: 138, amp: 28, freq: 0.0044, speed: -0.52,
      edge: 'rgba(130, 240, 255, 0.56)',
      colors: ['rgba(94, 232, 255, 0)', 'rgba(86, 238, 255, 0.62)', 'rgba(222, 92, 255, 0.48)', 'rgba(216, 86, 255, 0)'],
    },
    {
      baseY: 66, amp: 20, freq: 0.0068, speed: 0.9,
      edge: 'rgba(148, 255, 188, 0.52)',
      colors: ['rgba(128, 255, 174, 0)', 'rgba(120, 255, 184, 0.54)', 'rgba(72, 206, 255, 0.28)', 'rgba(68, 200, 255, 0)'],
    },
  ];

  for (let r = 0; r < ribbons.length; r++) {
    const rb = ribbons[r];
    ctx.beginPath();
    const steps = 42;
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const x = (i / steps) * CANVAS_WIDTH;
      const wave = Math.sin(x * rb.freq + elapsed * rb.speed + r * 1.9) * rb.amp
        + Math.cos(x * rb.freq * 2.1 - elapsed * rb.speed * 0.6) * (rb.amp * 0.45);
      const y = rb.baseY + wave;
      pts.push({ x, y });
      if (i === 0) ctx.moveTo(x, y - 62);
      else ctx.lineTo(x, y - 62);
    }
    for (let i = steps; i >= 0; i--) {
      ctx.lineTo(pts[i].x, pts[i].y + 70);
    }
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, rb.baseY - 62, 0, rb.baseY + 70);
    grad.addColorStop(0, rb.colors[0]);
    grad.addColorStop(0.36, rb.colors[1]);
    grad.addColorStop(0.7, rb.colors[2]);
    grad.addColorStop(1, rb.colors[3]);
    ctx.globalAlpha = Math.min(1, strength);
    ctx.fillStyle = grad;
    ctx.fill();

    // Luminous lower curtain spine so aurora ribbons read crisply at thumbnail size
    ctx.strokeStyle = rb.edge;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const y = pts[i].y + 8;
      if (i === 0) ctx.moveTo(pts[i].x, y);
      else ctx.lineTo(pts[i].x, y);
    }
    ctx.stroke();

    // Vertical aurora curtain shimmer strokes
    ctx.strokeStyle = `rgba(156, 255, 228, ${(0.24 * strength).toFixed(3)})`;
    ctx.lineWidth = 2.2;
    for (let i = 2; i < steps; i += 3) {
      const pt = pts[i];
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y - 42);
      ctx.lineTo(pt.x + 8, pt.y + 44);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawHalo(ctx, x, y, r0, r1, stops) {
  const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
  for (const [p, c] of stops) g.addColorStop(p, c);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r1, 0, Math.PI * 2);
  ctx.fill();
}

function renderCelestialBody(ctx, celestial, elapsed) {
  ctx.save();
  const { x, y, radius: r, kind } = celestial;
  if (kind === 'sun' || kind === 'sunrise') {
    drawHalo(ctx, x, y, r * 0.4, r * 3.8, [
      [0, 'rgba(255,244,184,0.95)'], [0.35, 'rgba(255,186,86,0.55)'], [1, 'rgba(255,114,68,0)'],
    ]);
    const disk = ctx.createLinearGradient(x, y - r, x, y + r);
    disk.addColorStop(0, '#fff9d6');
    disk.addColorStop(0.6, '#ffd25a');
    disk.addColorStop(1, '#ff8547');
    ctx.fillStyle = disk;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    if (kind === 'sunrise') {
      ctx.globalCompositeOperation = 'screen';
      ctx.strokeStyle = 'rgba(255,224,130,0.16)';
      ctx.lineWidth = 18;
      for (let i = 0; i < 8; i++) {
        const ang = -Math.PI * 0.92 + (i / 7) * Math.PI * 0.84 + Math.sin(elapsed * 0.4 + i) * 0.02;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(ang) * 320, y + Math.sin(ang) * 260);
        ctx.stroke();
      }
    }
  } else {
    drawHalo(ctx, x, y, r * 0.5, r * 3.5, [
      [0, 'rgba(220,246,255,0.72)'], [0.4, 'rgba(116,212,255,0.24)'], [1, 'rgba(80,160,255,0)'],
    ]);
    ctx.fillStyle = '#eef8ff';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function renderClouds(ctx, elapsed, pal, timeProgress) {
  const drift = (elapsed * 6) % (CANVAS_WIDTH + 340);
  const clouds = [[180, 84, 190, 24], [540, 120, 230, 26], [960, 92, 210, 22], [1210, 144, 170, 18]];
  const warmAlpha = timeProgress > 0.35 && timeProgress < 0.8 ? 0.18 : 0.42;
  ctx.save();
  for (const [x0, y, w, h] of clouds) {
    const cx = ((x0 + drift) % (CANVAS_WIDTH + 300)) - 150;
    const grad = ctx.createLinearGradient(cx, y - h, cx, y + h);
    grad.addColorStop(0, rgbCss(pal.mid, warmAlpha * 0.7));
    grad.addColorStop(1, rgbCss(pal.horiz, warmAlpha));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, y, w * 0.5, h, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - w * 0.24, y + 4, w * 0.32, h * 0.72, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + w * 0.26, y + 5, w * 0.3, h * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRidge(ctx, peaks, baseY, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, baseY);
  for (const [px, py] of peaks) ctx.lineTo(px, py);
  ctx.lineTo(CANVAS_WIDTH, baseY);
  ctx.closePath();
  ctx.fill();
}

function renderMountains(ctx, pal, timeProgress, auroraStrength) {
  const isNight = timeProgress > 0.35 && timeProgress < 0.82;
  drawRidge(ctx, [
    [0, 232], [110, 198], [240, 224], [385, 178], [520, 214], [670, 192],
    [790, 236], [965, 228], [1085, 174], [1205, 206], [1280, 190],
  ], HORIZON_Y, isNight ? '#162552' : '#4a2968');

  drawRidge(ctx, [
    [0, 250], [95, 234], [190, 248], [320, 226], [460, 252], [610, 238],
    [740, 260], [885, 266], [1025, 242], [1155, 224], [1280, 244],
  ], HORIZON_Y + 2, isNight ? '#0c1738' : '#261742');

  const rimAlpha = isNight ? 0.22 + auroraStrength * 0.25 : 0.42;
  ctx.strokeStyle = isNight && auroraStrength > 0.3 ? `rgba(110,255,218,${rimAlpha.toFixed(3)})` : rgbCss(pal.horiz, rimAlpha);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, HORIZON_Y);
  ctx.lineTo(CANVAS_WIDTH, HORIZON_Y);
  ctx.stroke();
}
