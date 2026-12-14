// Splash spray droplets, golden sparkles, floating coin/weight popups, and screen-space banners.

export function createParticleSystem() {
  return {
    droplets: [],
    popups: [],
    banners: [],
  };
}

function trimDroplets(particles) {
  if (particles.droplets.length > 260) particles.droplets.splice(0, particles.droplets.length - 260);
}

export function spawnSplashBurst(particles, x, y, count = 18, power = 1.0, palette = ['#ffffff', '#ffe59c', '#98ecff'], rng = null) {
  const rand = rng ? () => rng.next() : () => Math.random();
  for (let i = 0; i < count; i++) {
    const angle = -Math.PI * (0.14 + rand() * 0.72), speed = (95 + rand() * 220) * power;
    particles.droplets.push({
      x: x + (rand() - 0.5) * 28, y: y + (rand() - 0.5) * 10,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 35 * power,
      gravity: 480, size: (2.4 + rand() * 4.4) * Math.min(1.4, power),
      color: palette[i % palette.length], life: 0.45 + rand() * 0.55, maxLife: 1.0, sparkle: false,
    });
  }
  trimDroplets(particles);
}

export function spawnGoldenSparkles(particles, x, y, count = 20, color = '#ffd84d', rng = null) {
  const rand = rng ? () => rng.next() : () => Math.random();
  for (let i = 0; i < count; i++) {
    const angle = rand() * Math.PI * 2, speed = 45 + rand() * 145;
    particles.droplets.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 25,
      gravity: 90, size: 2.5 + rand() * 4.0, color: i % 3 === 0 ? '#ffffff' : color,
      life: 0.55 + rand() * 0.6, maxLife: 1.15, sparkle: true,
    });
  }
  trimDroplets(particles);
}

export function spawnFloatingPopup(particles, x, y, text, subtext = '', color = '#ffd84d', scale = 1.0) {
  particles.popups.push({
    x,
    y,
    vy: -44,
    text,
    subtext,
    color,
    scale,
    life: 1.8,
    maxLife: 1.8,
  });
}

export function spawnCelebrationBanner(particles, title, subtitle = '', accentColor = '#ffd84d', duration = 2.4) {
  const safeDuration = Math.max(0.1, Number.isFinite(duration) ? duration : 2.4);
  particles.banners.push({
    title,
    subtitle,
    accentColor,
    life: safeDuration,
    maxLife: safeDuration,
  });
  if (particles.banners.length > 2) {
    particles.banners.shift();
  }
}

export function updateParticles(particles, dt) {
  for (let i = particles.droplets.length - 1; i >= 0; i--) {
    const p = particles.droplets[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.droplets.splice(i, 1);
      continue;
    }
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }

  for (let i = particles.popups.length - 1; i >= 0; i--) {
    const pop = particles.popups[i];
    pop.life -= dt;
    if (pop.life <= 0) {
      particles.popups.splice(i, 1);
      continue;
    }
    pop.y += pop.vy * dt;
    pop.vy *= Math.pow(0.96, dt * 60);
  }

  for (let i = particles.banners.length - 1; i >= 0; i--) {
    const b = particles.banners[i];
    b.life -= dt;
    if (b.life <= 0) {
      particles.banners.splice(i, 1);
    }
  }
}
