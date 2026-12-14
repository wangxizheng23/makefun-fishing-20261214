// Casting charge meter, projectile arc flight, waiting phase, nibbles, and bite/strike windows.

import { rollSpeciesForCast } from './species.js';

export const SWEET_SPOT_MIN = 0.72;
export const SWEET_SPOT_MAX = 0.88;

export function createCastState() {
  return {
    stage: 'idle', power: 0, chargeDir: 1, perfectCast: false, zoneId: 'shallows',
    bobber: { x: 420, y: 440, startX: 220, startY: 360, targetX: 480, targetY: 455, arcT: 0, inWater: false, zoneId: 'shallows', bobPhase: 0, plunge: 0 },
    waitTimer: 0, nibbleTimer: 0, nibblesLeft: 0, pendingSpecies: null,
    biteElapsed: 0, biteDuration: 1.2, perfectStart: 0.08, perfectEnd: 0.36, rodWhip: 0,
  };
}

export function startCastCharge(cast, zoneId) {
  Object.assign(cast, { stage: 'charging', zoneId, power: 0.06, chargeDir: 1, perfectCast: false, pendingSpecies: null });
  cast.bobber.inWater = false;
  cast.bobber.plunge = 0;
}

export function updateCastCharge(cast, dt) {
  if (cast.stage !== 'charging') return;
  const speed = 1.32;
  cast.power += cast.chargeDir * speed * dt;
  if (cast.power >= 1) {
    cast.power = 1;
    cast.chargeDir = -1;
  } else if (cast.power <= 0.04) {
    cast.power = 0.04;
    cast.chargeDir = 1;
  }
}

export function releaseCast(cast, zone, rodTip, rng) {
  if (cast.stage !== 'charging') return { launched: false, perfectCast: false };
  const perfectCast = cast.power >= SWEET_SPOT_MIN && cast.power <= SWEET_SPOT_MAX;
  cast.perfectCast = perfectCast;
  cast.stage = 'flying';
  cast.zoneId = zone.id;
  cast.rodWhip = 1.0;

  const spanX = zone.maxX - zone.minX;
  const targetX = zone.minX + spanX * (0.2 + cast.power * 0.68) + rng.range(-18, 18);
  const clampedX = Math.max(zone.minX + 18, Math.min(zone.maxX - 18, targetX));
  const targetY = rng.range(zone.waterYMin + 12, zone.waterYMax - 12);

  cast.bobber.startX = rodTip.x;
  cast.bobber.startY = rodTip.y;
  cast.bobber.targetX = clampedX;
  cast.bobber.targetY = targetY;
  cast.bobber.x = rodTip.x;
  cast.bobber.y = rodTip.y;
  cast.bobber.arcT = 0;
  cast.bobber.inWater = false;
  cast.bobber.zoneId = zone.id;
  cast.bobber.plunge = 0;

  return { launched: true, perfectCast };
}

export function updateCastSimulation(cast, dt, { zone, baitTier, weatherInfo, timeProgress, rng }) {
  const events = [];
  cast.rodWhip = Math.max(0, cast.rodWhip - dt * 3.5);
  cast.bobber.bobPhase += dt * 4.2;

  if (cast.stage === 'charging') {
    updateCastCharge(cast, dt);
    return events;
  }

  if (cast.stage === 'flying') {
    cast.bobber.arcT = Math.min(1, cast.bobber.arcT + dt * 2.1);
    const t = cast.bobber.arcT;
    const ease = 1 - Math.pow(1 - t, 2);
    cast.bobber.x = cast.bobber.startX + (cast.bobber.targetX - cast.bobber.startX) * ease;
    const linearY = cast.bobber.startY + (cast.bobber.targetY - cast.bobber.startY) * t;
    const arcLift = Math.sin(t * Math.PI) * 145;
    cast.bobber.y = linearY - arcLift;

    if (t >= 1) {
      cast.bobber.x = cast.bobber.targetX;
      cast.bobber.y = cast.bobber.targetY;
      cast.bobber.inWater = true;
      cast.stage = 'waiting';

      const species = rollSpeciesForCast(rng, {
        zoneId: zone.id,
        baitRarityBonus: baitTier.rarityBonus,
        weatherId: weatherInfo.id,
        timeProgress,
        perfectCast: cast.perfectCast,
      });
      cast.pendingSpecies = species;

      const biteRate = zone.biteSpeedMult * weatherInfo.biteMult * baitTier.biteBonus * (cast.perfectCast ? 1.18 : 1.0);
      const baseWait = rng.range(2.2, 4.6) / Math.max(0.5, biteRate);
      cast.waitTimer = Math.max(1.15, baseWait);
      cast.nibblesLeft = rng.int(1, 2);
      cast.nibbleTimer = cast.waitTimer * rng.range(0.32, 0.56);

      events.push({ type: 'splash_land', x: cast.bobber.x, y: cast.bobber.y, perfectCast: cast.perfectCast });
    }
    return events;
  }

  if (cast.stage === 'waiting') {
    cast.waitTimer -= dt;
    cast.bobber.plunge = Math.max(0, cast.bobber.plunge - dt * 5);

    if (cast.nibblesLeft > 0) {
      cast.nibbleTimer -= dt;
      if (cast.nibbleTimer <= 0 && cast.waitTimer > 0.45) {
        cast.nibblesLeft -= 1;
        cast.nibbleTimer = cast.waitTimer * 0.52;
        cast.bobber.plunge = 0.45;
        events.push({ type: 'nibble', x: cast.bobber.x, y: cast.bobber.y });
      }
    }

    if (cast.waitTimer <= 0 && cast.pendingSpecies) {
      cast.stage = 'biting';
      cast.biteElapsed = 0;
      cast.biteDuration = cast.pendingSpecies.biteWindow;
      // Gold PERFECT STRIKE window sits just after human reaction floor (0.10s)
      cast.perfectStart = 0.10;
      cast.perfectEnd = Math.min(cast.biteDuration * 0.72, 0.10 + cast.pendingSpecies.perfectWindow);
      cast.bobber.plunge = 1.0;
      events.push({
        type: 'bite',
        x: cast.bobber.x,
        y: cast.bobber.y,
        species: cast.pendingSpecies,
      });
    }
    return events;
  }

  if (cast.stage === 'biting') {
    cast.biteElapsed += dt;
    cast.bobber.plunge = 0.82 + Math.sin(cast.biteElapsed * 26) * 0.22;
    if (cast.biteElapsed >= cast.biteDuration) {
      const missedSpecies = cast.pendingSpecies;
      resetCastToIdle(cast);
      events.push({ type: 'bite_missed', species: missedSpecies, x: cast.bobber.x, y: cast.bobber.y });
    }
    return events;
  }

  return events;
}

export function attemptStrike(cast) {
  if (cast.stage === 'biting' && cast.pendingSpecies) {
    const t = cast.biteElapsed;
    const perfect = t >= cast.perfectStart && t <= cast.perfectEnd;
    const species = cast.pendingSpecies;
    const bobberPos = { x: cast.bobber.x, y: cast.bobber.y, zoneId: cast.bobber.zoneId };
    cast.rodWhip = 1.0;
    return {
      result: 'hooked',
      perfect,
      species,
      perfectCast: cast.perfectCast,
      bobberPos,
    };
  }
  if (cast.stage === 'waiting') {
    const pos = { x: cast.bobber.x, y: cast.bobber.y };
    resetCastToIdle(cast);
    return { result: 'early', pos };
  }
  return { result: 'none' };
}

export function resetCastToIdle(cast) {
  cast.stage = 'idle';
  cast.power = 0;
  cast.perfectCast = false;
  cast.bobber.inWater = false;
  cast.bobber.plunge = 0;
  cast.pendingSpecies = null;
  cast.waitTimer = 0;
  cast.biteElapsed = 0;
}
