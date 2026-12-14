// Hooked fish fight AI, tension meter dynamics, snap zone risk, breaching arcs, and landing resolution.

import { DOCK_RIGHT_X, HORIZON_Y } from './config.js';

export function createFightState(species, weightInfo, zone, { perfectStrike, bobberPos, rng }) {
  const startDistance = Math.round(zone.baseDistance * (perfectStrike ? 0.84 : 1.0));
  const maxStamina = Math.round(species.stamina * (0.9 + weightInfo.ratio * 0.3));
  const startStamina = Math.round(maxStamina * (perfectStrike ? 0.78 : 1.0));

  const initialBehavior = pickInitialBehavior(species, rng);
  const startBreaching = initialBehavior === 'breaching';
  const breachDuration = startBreaching ? rng.range(0.95, 1.35) : 1.0;
  const breachPeak = startBreaching ? 74 + species.rarity * 12 + weightInfo.ratio * 24 : 0;

  return {
    species,
    weight: weightInfo.weight,
    weightRatio: weightInfo.ratio,
    trophy: weightInfo.trophy,
    perfectStrike,
    zoneId: zone.id,
    startDistance,
    distance: startDistance,
    maxDistance: Math.round(zone.baseDistance * 1.48),
    stamina: startStamina,
    maxStamina,
    tension: perfectStrike ? 38 : 30,
    snapDamage: 0,
    slackTime: 0,
    behavior: initialBehavior,
    behaviorTimer: startBreaching ? breachDuration : 1.5,
    breachHeight: 0,
    breachPeak,
    breachDuration,
    breachElapsed: 0,
    breachSplashed: false,
    fishX: bobberPos.x,
    fishY: bobberPos.y,
    anchorY: bobberPos.y,
    thrashPhase: 0,
    wakeTimer: 0,
    rodBend: 0.55,
    outcome: null, // 'landed' | 'snapped' | 'escaped'
  };
}

function pickInitialBehavior(species, rng) {
  if (species.fightStyle === 'runner') return 'running';
  if (species.fightStyle === 'diver') return 'diving';
  if (species.fightStyle === 'thrasher') return rng.chance(0.55) ? 'breaching' : 'running';
  return 'running';
}

const STYLE_WEIGHTS = {
  runner: [['running', 58], ['breaching', 22], ['diving', 20]],
  diver: [['diving', 56], ['running', 26], ['breaching', 18]],
  thrasher: [['breaching', 46], ['running', 32], ['diving', 22]],
  steady: [['running', 42], ['diving', 34], ['breaching', 24]],
};

function chooseNextBehavior(fight, rng) {
  const staminaRatio = fight.stamina / Math.max(1, fight.maxStamina);
  const restChance = staminaRatio < 0.25 ? 0.62 : staminaRatio < 0.55 ? 0.44 : 0.30;

  if (fight.behavior !== 'resting' && rng.chance(restChance)) {
    fight.behavior = 'resting';
    fight.behaviorTimer = rng.range(1.6, 2.7) * (1.25 - staminaRatio * 0.35);
    return;
  }

  const rows = STYLE_WEIGHTS[fight.species.fightStyle] || STYLE_WEIGHTS.steady;
  const next = rng.weightedPick(rows.map(([item, weight]) => ({ item, weight })));
  fight.behavior = next;
  if (next === 'breaching') {
    fight.breachDuration = rng.range(0.95, 1.35);
    fight.breachElapsed = 0;
    fight.breachSplashed = false;
    fight.breachPeak = 74 + fight.species.rarity * 12 + fight.weightRatio * 24;
    fight.behaviorTimer = fight.breachDuration;
  } else {
    fight.behaviorTimer = next === 'running' ? rng.range(1.1, 2.0) : rng.range(1.2, 2.1);
  }
}

export function updateFight(fight, dt, reeling, lineTier, rng) {
  const events = [];
  if (fight.outcome) return events;

  fight.thrashPhase += dt * (fight.behavior === 'resting' ? 4.5 : 15.5);
  fight.behaviorTimer -= dt;

  if (fight.behaviorTimer <= 0) {
    const prev = fight.behavior;
    chooseNextBehavior(fight, rng);
    if (fight.behavior === 'breaching' && prev !== 'breaching') {
      events.push({ type: 'breach_start', x: fight.fishX, y: fight.fishY, species: fight.species });
    }
  }

  const strength = fight.species.strength;
  const staminaRatio = fight.stamina / Math.max(1, fight.maxStamina);
  const fatigueMult = 0.58 + staminaRatio * 0.42;

  // Fish pull & tension profile per behavior
  let fishPull = 0;
  let tensionGainOnReel = 0;
  let passiveTension = 0;

  if (fight.behavior === 'running') {
    fishPull = 17.5 * strength * fatigueMult;
    tensionGainOnReel = 50 * strength * fatigueMult;
    passiveTension = 10 * strength * fatigueMult;
  } else if (fight.behavior === 'diving') {
    fishPull = 12.5 * strength * fatigueMult;
    tensionGainOnReel = 44 * strength * fatigueMult;
    passiveTension = 8 * strength * fatigueMult;
  } else if (fight.behavior === 'breaching') {
    fight.breachElapsed += dt;
    const p = Math.min(1, fight.breachElapsed / Math.max(0.1, fight.breachDuration));
    fight.breachHeight = Math.sin(p * Math.PI) * fight.breachPeak;
    if (p > 0.92 && !fight.breachSplashed && fight.breachPeak > 0) {
      fight.breachSplashed = true;
      events.push({ type: 'breach_splash', x: fight.fishX, y: fight.fishY });
    }
    fishPull = 9.5 * strength * fatigueMult;
    tensionGainOnReel = 46 * strength * fatigueMult;
    passiveTension = 6 * strength * fatigueMult;
  } else {
    // resting
    fight.breachHeight = Math.max(0, fight.breachHeight - dt * 160);
    fishPull = 2.0 * strength;
    tensionGainOnReel = 17 * strength;
    passiveTension = -14;
  }

  if (fight.behavior !== 'breaching') {
    fight.breachHeight = Math.max(0, fight.breachHeight - dt * 180);
  }

  if (reeling) {
    const reelForce = 30.5 * lineTier.reelPower;
    const netReel = Math.max(2.5, reelForce - fishPull * 0.56);
    fight.distance -= netReel * dt;
    fight.tension += tensionGainOnReel * dt;
    fight.stamina = Math.max(0, fight.stamina - (10.5 + (fight.behavior === 'resting' ? 3 : 5.5)) * dt);
    fight.slackTime = Math.max(0, fight.slackTime - dt * 2.5);
  } else {
    fight.distance += fishPull * 0.72 * dt;
    const coolRate = fight.behavior === 'resting' ? 54 : 39;
    fight.tension += (passiveTension - coolRate) * dt;
    fight.stamina = Math.max(0, fight.stamina - (fight.behavior === 'resting' ? 1.5 : 4.2) * dt);
    if (fight.tension <= 6) {
      fight.slackTime += dt;
    } else {
      fight.slackTime = Math.max(0, fight.slackTime - dt * 1.8);
    }
  }

  fight.distance = Math.max(0, fight.distance);
  fight.tension = Math.max(0, Math.min(100, fight.tension));

  // Snap zone check
  if (fight.tension >= lineTier.snapStart) {
    const excess = fight.tension - lineTier.snapStart;
    const buildRate = ((16 + excess * 2.55) / lineTier.snapResist) * dt;
    fight.snapDamage = Math.min(100, fight.snapDamage + buildRate);
    if (fight.snapDamage >= 100) {
      fight.outcome = 'snapped';
      events.push({ type: 'line_snapped', x: fight.fishX, y: fight.fishY, species: fight.species });
      return events;
    }
  } else {
    fight.snapDamage = Math.max(0, fight.snapDamage - 22 * dt);
  }

  // Escape check (ran too far or sustained zero-tension slack)
  if (fight.distance >= fight.maxDistance || fight.slackTime >= 5.2) {
    fight.outcome = 'escaped';
    events.push({
      type: 'fish_escaped',
      reason: fight.slackTime >= 5.2 ? 'slack' : 'distance',
      x: fight.fishX,
      y: fight.fishY,
      species: fight.species,
    });
    return events;
  }

  // Landing check
  if (fight.distance <= 0) {
    fight.distance = 0;
    fight.outcome = 'landed';
    events.push({ type: 'fish_landed', x: fight.fishX, y: fight.fishY, species: fight.species });
    return events;
  }

  // Map fight distance to lake visual coordinates
  const progress = Math.max(0, Math.min(1.25, fight.distance / Math.max(1, fight.startDistance)));
  const minFishX = DOCK_RIGHT_X + 76;
  const maxFishX = Math.min(1195, DOCK_RIGHT_X + 260 + fight.startDistance * 6.4);
  const lateralWave = Math.sin(fight.thrashPhase * 0.35) * (fight.behavior === 'resting' ? 6 : 22);
  fight.fishX = minFishX + (maxFishX - minFishX) * Math.min(1.06, progress);
  const depthOffset = fight.behavior === 'diving' ? 28 : 0;
  fight.fishY = Math.max(
    HORIZON_Y + 46,
    Math.min(585, fight.anchorY + depthOffset + lateralWave * 0.45),
  );
  fight.rodBend = 0.25 + (fight.tension / 100) * 0.78;

  // Periodic wake ripples and spray while surging
  fight.wakeTimer -= dt;
  if (fight.wakeTimer <= 0) {
    fight.wakeTimer = fight.behavior === 'resting' ? 0.45 : 0.14;
    events.push({
      type: 'fight_wake',
      x: fight.fishX,
      y: fight.fishY,
      behavior: fight.behavior,
      breachHeight: fight.breachHeight,
    });
  }

  return events;
}

export function getBehaviorLabel(behavior) {
  switch (behavior) {
    case 'running':
      return { text: 'SURGING — EASE OFF!', color: '#ff6b57' };
    case 'diving':
      return { text: 'DIVING DEEP — STEADY!', color: '#70a8ff' };
    case 'breaching':
      return { text: 'BREACHING! HOLD STEADY!', color: '#ffd84d' };
    default:
      return { text: 'TIRED — REEL HARD!', color: '#59f2a8' };
  }
}
