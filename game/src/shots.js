// Deterministic ?shot=cover|fight|log|dawn&seed=N scene stager driven through the real game rules.

import { formatShiftClock, getZoneById } from './config.js';
import { getSpeciesById } from './species.js';
import { setWeatherImmediate } from './weather.js';
import { createFightState } from './fight.js';
import { recordComboCatch } from './combo.js';
import { purchaseUpgrade, recordCatch, saveBestDayIfRecord } from './economy.js';
import { spawnWaterRipple } from './lake.js';
import { spawnFloatingPopup, spawnGoldenSparkles, spawnSplashBurst } from './particles.js';

function stageCatchHistory(game, rows) {
  const { state } = game;
  for (const [id, weight, perfect, clock, night = false] of rows) {
    const sp = getSpeciesById(id);
    const comboRes = recordComboCatch(state.combo, Boolean(perfect));
    const ratio = (weight - sp.minWeight) / Math.max(0.1, sp.maxWeight - sp.minWeight);
    recordCatch(state.economy, {
      species: sp,
      weight,
      weightRatio: Math.max(0, Math.min(1, ratio)),
      trophy: ratio >= 0.78,
      comboMultiplier: comboRes.multiplier,
      perfectStrike: Boolean(perfect),
      timeClock: clock,
      isNight: Boolean(night),
    });
  }
}

function advanceDroplets(droplets, steps, dt) {
  for (let i = 0; i < steps; i++) {
    for (const d of droplets) {
      d.vy += d.gravity * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
    }
  }
}

export function applyShotScene(game, shotName) {
  const { state } = game;
  const shot = String(shotName || '').toLowerCase();
  if (!['cover', 'fight', 'log', 'dawn'].includes(shot)) return false;

  state.screen = 'playing';
  state.catchCard = null;
  state.fight = null;
  state.reeling = false;

  if (shot === 'cover') {
    state.timeProgress = 0.08;
    state.elapsed = 14.4;
    state.selectedZoneId = 'deep';
    setWeatherImmediate(state.weather, 'breeze');

    stageCatchHistory(game, [
      ['sunscale-dace', 1.2, 0, '18:38'], ['lantern-perch', 2.1, 0, '18:46'],
      ['copper-carp', 4.8, 1, '18:55'], ['amber-bass', 4.9, 0, '19:03'],
      ['petal-koi', 4.1, 1, '19:11'], ['moonfin-trout', 5.6, 1, '19:18'],
    ]);
    Object.assign(state.combo, { streak: 3, multiplier: 3, bestMultiplier: 3, flamePulse: 0.85 });
    purchaseUpgrade(state.economy, 'line');

    const fight = createFightState(
      getSpeciesById('gilded-leviathan'),
      { weight: 26.8, ratio: 0.72, trophy: true },
      getZoneById('deep'),
      { perfectStrike: true, bobberPos: { x: 785, y: 472, zoneId: 'deep' }, rng: state.rng },
    );
    Object.assign(fight, {
      behavior: 'breaching', breachHeight: 104, breachPeak: 112,
      fishX: 776, fishY: 474, distance: 34, tension: 64, rodBend: 0.88, thrashPhase: 1.4,
    });
    state.fight = fight;

    spawnWaterRipple(state.lake, 776, 478, 78, '#ffe699', 50);
    spawnWaterRipple(state.lake, 776, 478, 42, '#ffffff', 40);
    spawnSplashBurst(state.particles, 776, 472, 34, 1.35, ['#ffffff', '#ffe58f', '#9beeff'], state.rng);
    spawnGoldenSparkles(state.particles, 776, 376, 20, '#ffd84d', state.rng);
    advanceDroplets(state.particles.droplets, 6, 0.025);
    spawnFloatingPopup(state.particles, 1010, 262, 'PERFECT STRIKE!', '+35% VALUE · LEVIATHAN', '#ffd84d', 1.02);
    return true;
  }

  if (shot === 'fight') {
    state.timeProgress = 0.57;
    state.elapsed = 32.5;
    state.selectedZoneId = 'deep';
    setWeatherImmediate(state.weather, 'aurora');

    stageCatchHistory(game, [
      ['lantern-perch', 2.1, 1, '18:50'], ['copper-carp', 5.2, 0, '19:20'],
      ['marsh-pike', 6.4, 1, '20:10'], ['velvet-catfish', 10.6, 1, '21:15', 1],
      ['indigo-walleye', 8.4, 1, '22:30', 1], ['moonfin-trout', 6.2, 1, '23:18', 1],
      ['starlight-sturgeon', 18.2, 1, '00:12', 1],
    ]);
    Object.assign(state.combo, { streak: 4, multiplier: 4, bestMultiplier: 4, flamePulse: 0.95 });
    for (const cat of ['bait', 'line', 'lantern']) purchaseUpgrade(state.economy, cat);

    const fight = createFightState(
      getSpeciesById('aurora-eel'),
      { weight: 12.2, ratio: 0.86, trophy: true },
      getZoneById('deep'),
      { perfectStrike: true, bobberPos: { x: 895, y: 452, zoneId: 'deep' }, rng: state.rng },
    );
    Object.assign(fight, {
      behavior: 'running', breachHeight: 0, fishX: 890, fishY: 448,
      distance: 48, tension: 85, snapDamage: 42, rodBend: 0.96, thrashPhase: 2.2,
    });
    state.fight = fight;
    state.reeling = true;

    spawnWaterRipple(state.lake, 890, 452, 74, '#48ffe3', 55);
    spawnWaterRipple(state.lake, 890, 452, 40, '#ffffff', 42);
    spawnSplashBurst(state.particles, 890, 446, 22, 1.05, ['#ffffff', '#48ffe3', '#e88cff'], state.rng);
    advanceDroplets(state.particles.droplets, 4, 0.02);
    return true;
  }

  if (shot === 'log') {
    state.timeProgress = 0.31;
    state.elapsed = 21.0;
    state.selectedZoneId = 'reeds';
    setWeatherImmediate(state.weather, 'breeze');

    stageCatchHistory(game, [
      ['sunscale-dace', 1.4, 1, '18:36'], ['lantern-perch', 2.5, 0, '18:49'],
      ['copper-carp', 5.8, 0, '19:05'], ['petal-koi', 4.8, 1, '19:24'],
      ['marsh-pike', 6.9, 0, '19:42'], ['amber-bass', 5.1, 0, '20:01'],
      ['amber-bass', 5.9, 1, '20:14'], ['velvet-catfish', 11.4, 0, '20:28'],
      ['moonfin-trout', 6.5, 1, '20:54'],
    ]);
    for (const cat of ['bait', 'line', 'creel', 'lantern']) purchaseUpgrade(state.economy, cat);
    state.screen = 'log';
    return true;
  }

  if (shot === 'dawn') {
    state.timeProgress = 1.0;
    state.elapsed = 44.0;
    state.selectedZoneId = 'deep';
    setWeatherImmediate(state.weather, 'calm');

    stageCatchHistory(game, [
      ['sunscale-dace', 1.5, 1, '18:40'], ['lantern-perch', 2.6, 1, '18:58'],
      ['copper-carp', 6.0, 1, '19:22'], ['petal-koi', 5.0, 1, '19:56'],
      ['marsh-pike', 7.2, 1, '20:44'], ['amber-bass', 5.8, 1, '21:30', 1],
      ['velvet-catfish', 12.1, 1, '22:18', 1], ['moonfin-trout', 6.6, 1, '23:12', 1],
      ['indigo-walleye', 9.2, 1, '00:25', 1], ['aurora-eel', 12.6, 1, '01:48', 1],
      ['starlight-sturgeon', 19.8, 1, '03:16', 1], ['gilded-leviathan', 28.4, 1, formatShiftClock(0.92), 0],
    ]);
    purchaseUpgrade(state.economy, 'creel');
    purchaseUpgrade(state.economy, 'lantern');
    state.combo.bestMultiplier = 5;
    state.combo.multiplier = 5;
    saveBestDayIfRecord(state.economy, state.combo.bestMultiplier);
    state.screen = 'dawn';
    return true;
  }

  return false;
}
