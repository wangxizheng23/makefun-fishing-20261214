// Lake geometry, animated underwater fish shadows, swaying reeds, lily pads, and ripples.

import { DEPTH_ZONES, HORIZON_Y } from './config.js';
import { getSpeciesForZone } from './species.js';

export function createLakeState(rng) {
  const reeds = [];
  const reedClusters = [
    [590, 368, 14, 0.9], [655, 350, 16, 0.82], [790, 342, 13, 0.76], [855, 362, 15, 0.88], [295, 486, 11, 1.18],
  ];
  for (const [cx, cy, count, scale] of reedClusters) {
    for (let i = 0; i < count; i++) {
      reeds.push({
        x: cx + rng.range(-36, 36), y: cy + rng.range(-10, 12),
        height: rng.range(36, 68) * scale, lean: rng.range(-0.18, 0.18),
        phase: rng.range(0, Math.PI * 2), hasCattail: rng.chance(0.32),
      });
    }
  }

  const lilies = [];
  for (let i = 0; i < 11; i++) {
    lilies.push({
      x: rng.range(345, 575), y: rng.range(430, 565), rx: rng.range(16, 28), ry: rng.range(7, 12),
      notch: rng.range(0, Math.PI * 2), hasFlower: i % 3 === 0, phase: rng.range(0, Math.PI * 2),
    });
  }

  const shadows = [];
  for (const zone of DEPTH_ZONES) {
    const zoneSpecies = getSpeciesForZone(zone.id);
    const count = zone.id === 'deep' ? 4 : 4;
    for (let i = 0; i < count; i++) {
      const sp = zoneSpecies[i % zoneSpecies.length];
      shadows.push(createFishShadow(rng, zone, sp, false));
    }
  }
  // Always include a brooding Legendary Leviathan shadow cruising the deep channel!
  const deepZone = DEPTH_ZONES[2];
  const leviathan = getSpeciesForZone('deep').find((s) => s.legendary);
  if (leviathan) {
    shadows.push(createFishShadow(rng, deepZone, leviathan, true));
  }

  return {
    time: 0,
    reeds,
    lilies,
    shadows,
    ripples: [],
  };
}

function createFishShadow(rng, zone, species, isLegendaryShadow) {
  return {
    zoneId: zone.id, speciesId: species.id,
    x: rng.range(zone.minX + 24, zone.maxX - 24), y: rng.range(zone.waterYMin + 28, zone.waterYMax + 46),
    vx: rng.range(12, 28) * (rng.chance(0.5) ? 1 : -1), vy: rng.range(-5, 5),
    size: isLegendaryShadow ? 58 : 20 + species.rarity * 7 + rng.range(0, 8),
    glowColor: species.glowColor, legendary: isLegendaryShadow, swimPhase: rng.range(0, Math.PI * 2), curious: 0,
  };
}

export function spawnWaterRipple(lake, x, y, maxRadius = 46, color = 'rgba(255, 240, 200, 0.7)', speed = 56) {
  lake.ripples.push({ x, y, radius: 4, maxRadius, color, speed, alpha: 0.9 });
  if (lake.ripples.length > 60) lake.ripples.splice(0, lake.ripples.length - 60);
}

export function updateLake(lake, dt, weather, bobber, rng) {
  lake.time += dt;

  // Ambient raindrop rings on water surface during rain
  if (weather.rainStrength > 0.15 && rng.chance(weather.rainStrength * dt * 14)) {
    spawnWaterRipple(
      lake,
      rng.range(260, 1250),
      rng.range(HORIZON_Y + 26, 680),
      rng.range(16, 30),
      'rgba(190, 224, 255, 0.45)',
      48,
    );
  }

  // Update ripples
  for (let i = lake.ripples.length - 1; i >= 0; i--) {
    const r = lake.ripples[i];
    r.radius += r.speed * dt;
    r.alpha = Math.max(0, 1 - r.radius / r.maxRadius);
    if (r.radius >= r.maxRadius) {
      lake.ripples.splice(i, 1);
    }
  }

  // Update cruising underwater fish shadows
  for (const s of lake.shadows) {
    const zone = DEPTH_ZONES.find((z) => z.id === s.zoneId) || DEPTH_ZONES[0];
    s.swimPhase += dt * (s.legendary ? 2.4 : 4.2);

    // If bobber is resting in this zone, nearby fish shadows subtly investigate it
    if (bobber && bobber.inWater && bobber.zoneId === s.zoneId) {
      const dx = bobber.x - s.x;
      const dy = bobber.y + 12 - s.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 170 && dist > 18) {
        s.vx += (dx / dist) * 24 * dt;
        s.vy += (dy / dist) * 14 * dt;
        s.curious = Math.min(1, s.curious + dt * 1.4);
      } else {
        s.curious = Math.max(0, s.curious - dt * 0.7);
      }
    } else {
      s.curious = Math.max(0, s.curious - dt);
    }

    // Clamp swim velocity
    const maxSpeed = s.legendary ? 26 : 38;
    const speed = Math.hypot(s.vx, s.vy);
    if (speed > maxSpeed) {
      s.vx = (s.vx / speed) * maxSpeed;
      s.vy = (s.vy / speed) * maxSpeed;
    }

    s.x += s.vx * dt;
    s.y += s.vy * dt + Math.sin(s.swimPhase * 0.5) * 4 * dt;

    // Gentle turn-around within zone boundaries
    const leftBound = zone.minX + 18;
    const rightBound = zone.maxX - 18;
    const topBound = zone.waterYMin + 24;
    const bottomBound = zone.waterYMax + 60;

    if (s.x < leftBound) {
      s.x = leftBound;
      s.vx = Math.abs(s.vx) + 6;
    } else if (s.x > rightBound) {
      s.x = rightBound;
      s.vx = -(Math.abs(s.vx) + 6);
    }
    if (s.y < topBound) {
      s.y = topBound;
      s.vy = Math.abs(s.vy) + 3;
    } else if (s.y > bottomBound) {
      s.y = bottomBound;
      s.vy = -(Math.abs(s.vy) + 3);
    }
  }
}
