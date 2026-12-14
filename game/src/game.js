// Central Gilded Tide game state coordinator, simulation step, action handlers, and canvas renderer.

import {
  BASE_SHIFT_REAL_SECONDS,
  DEPTH_ZONES,
  HORIZON_Y,
  formatShiftClock,
  getZoneById,
} from './config.js';
import { createRng, normalizeSeed } from './random.js';
import { rollFishWeight } from './species.js';
import { createWeatherSystem, getWeatherInfo, updateWeather } from './weather.js';
import { createLakeState, spawnWaterRipple, updateLake } from './lake.js';
import {
  attemptStrike,
  createCastState,
  releaseCast,
  resetCastToIdle,
  startCastCharge,
  updateCastSimulation,
} from './casting.js';
import { createFightState, updateFight } from './fight.js';
import { createComboState, recordComboCatch, resetCombo, updateCombo } from './combo.js';
import {
  createEconomyState,
  getNextUpgradeTier,
  getUpgradeTier,
  isCreelFull,
  purchaseUpgrade,
  recordCatch,
  saveBestDayIfRecord,
} from './economy.js';
import {
  createParticleSystem,
  spawnCelebrationBanner,
  spawnFloatingPopup,
  spawnGoldenSparkles,
  spawnSplashBurst,
  updateParticles,
} from './particles.js';
import { renderSky } from './render-sky.js';
import { computeRodTip, renderLakeScene } from './render-lake.js';
import { renderHudAndOverlays } from './render-hud.js';

function createSilentAudioStub() {
  const noop = () => {};
  return {
    unlock: noop, isMuted: () => true, toggleMute: () => true,
    playCast: noop, playSplash: noop, playNibble: noop, playBite: noop,
    playStrike: noop, playReelTick: noop, playSnap: noop, playCoin: noop,
    playCatch: noop, playDawnWin: noop,
  };
}

export function createGame({ seed = 1, audio = null } = {}) {
  const audioEngine = audio || createSilentAudioStub();

  const game = { seed: normalizeSeed(seed), audio: audioEngine, muted: false };

  function resetShift(newSeed, startImmediately = false) {
    const rng = createRng(normalizeSeed(newSeed));
    Object.assign(game, {
      seed: normalizeSeed(newSeed),
      rng,
      screen: startImmediately ? 'playing' : 'title',
      selectedZoneId: 'shallows',
      timeProgress: 0.06,
      shiftElapsed: 0,
      elapsed: 0,
      reeling: false,
      weather: createWeatherSystem(rng),
      lake: createLakeState(rng),
      cast: createCastState(),
      fight: null,
      combo: createComboState(),
      economy: createEconomyState(rng),
      particles: createParticleSystem(),
      catchCard: null,
      catchCardTimer: 0,
      uiButtons: [],
      lastRodTip: { x: 320, y: 310 },
    });
  }

  resetShift(seed, false);

  function getShiftDurationSeconds() {
    const lanternTier = getUpgradeTier(game.economy, 'lantern');
    return BASE_SHIFT_REAL_SECONDS + lanternTier.shiftBonusSec;
  }

  function finishShiftAtDawn() {
    game.screen = 'dawn';
    game.timeProgress = 1.0;
    game.reeling = false;
    game.fight = null;
    resetCastToIdle(game.cast);
    game.catchCard = null;
    game.catchCardTimer = 0;
    saveBestDayIfRecord(game.economy, game.combo.bestMultiplier);
    game.audio.playDawnWin();
  }

  function selectZone(zoneId) {
    if (game.screen !== 'playing') return false;
    if (game.fight && !game.fight.outcome) return false;
    if (game.cast.stage !== 'idle') return false;
    const valid = DEPTH_ZONES.find((z) => z.id === zoneId);
    if (!valid) return false;
    game.selectedZoneId = valid.id;
    return true;
  }

  function startShift() {
    if (game.screen === 'title') {
      game.screen = 'playing';
      game.audio.playCast(false);
    }
  }

  function toggleOverlay(target) {
    if (game.screen === 'title' || game.screen === 'dawn') return;
    if (game.fight && !game.fight.outcome) return; // Don't open shop mid-fight
    if (game.screen === target) {
      game.screen = 'playing';
    } else {
      resetCastToIdle(game.cast);
      game.reeling = false;
      game.catchCard = null;
      game.catchCardTimer = 0;
      game.screen = target;
    }
  }

  function togglePause() {
    if (game.screen === 'title' || game.screen === 'dawn') return;
    if (game.screen === 'shop' || game.screen === 'log') {
      game.screen = 'playing';
      return;
    }
    game.screen = game.screen === 'paused' ? 'playing' : 'paused';
    if (game.screen === 'paused') {
      game.reeling = false;
      if (game.cast.stage === 'charging') {
        resetCastToIdle(game.cast);
      }
    }
  }

  function toggleMute() {
    game.muted = game.audio.toggleMute();
  }

  function restartNewDay(explicitSeed = null) {
    const nextSeed = explicitSeed != null ? explicitSeed : ((game.seed * 1664525 + 1013904223) >>> 0) % 99999 + 1;
    resetShift(nextSeed, true);
  }

  function buyCategory(category) {
    if (game.screen !== 'shop' && game.screen !== 'log') {
      return { ok: false, reason: 'closed' };
    }
    if ((game.fight && !game.fight.outcome) || game.cast.stage !== 'idle') {
      return { ok: false, reason: 'busy' };
    }
    const result = purchaseUpgrade(game.economy, category);
    if (result.ok) {
      game.audio.playCoin();
      spawnCelebrationBanner(
        game.particles,
        `UPGRADED ${category.toUpperCase()}!`,
        `Equipped Lv.${result.tier.level} ${result.tier.label}`,
        '#ffd84d',
        2.0,
      );
    }
    return result;
  }

  function handlePrimaryDown(clickX = null, clickY = null) {
    if (game.screen === 'title') {
      startShift();
      return;
    }
    if (game.screen !== 'playing') return;

    if (game.catchCard) {
      game.catchCard = null;
      game.catchCardTimer = 0;
      return;
    }

    // Active fight: hold to reel
    if (game.fight && !game.fight.outcome) {
      game.reeling = true;
      return;
    }

    // Bite window or waiting: attempt strike
    if (game.cast.stage === 'biting' || game.cast.stage === 'waiting') {
      const strike = attemptStrike(game.cast);
      if (strike.result === 'hooked') {
        const zone = getZoneById(strike.bobberPos.zoneId);
        const weightInfo = rollFishWeight(game.rng, strike.species, strike.perfectCast);
        game.fight = createFightState(strike.species, weightInfo, zone, {
          perfectStrike: strike.perfect,
          bobberPos: strike.bobberPos,
          rng: game.rng,
        });
        resetCastToIdle(game.cast);
        game.reeling = true;
        game.audio.playStrike(strike.perfect);
        spawnSplashBurst(game.particles, strike.bobberPos.x, strike.bobberPos.y, strike.perfect ? 26 : 16, 1.1, undefined, game.rng);
        spawnWaterRipple(game.lake, strike.bobberPos.x, strike.bobberPos.y, 70, strike.perfect ? '#ffd84d' : '#ffffff', 72);
        if (strike.perfect) {
          spawnGoldenSparkles(game.particles, strike.bobberPos.x, strike.bobberPos.y - 24, 24, '#ffd84d', game.rng);
          spawnFloatingPopup(game.particles, strike.bobberPos.x, strike.bobberPos.y - 42, 'PERFECT STRIKE!', '+35% VALUE & COMBO', '#ffd84d', 1.08);
        } else {
          spawnFloatingPopup(game.particles, strike.bobberPos.x, strike.bobberPos.y - 36, 'HOOKED!', strike.species.name, '#7ce8ff', 0.92);
        }
      } else if (strike.result === 'early') {
        game.audio.playSplash(false);
        spawnFloatingPopup(game.particles, strike.pos.x, strike.pos.y - 22, 'TOO EARLY!', 'Wait for the plunge', '#ff8c7a', 0.85);
      }
      return;
    }

    // Idle: start charging cast (unless creel is full!)
    if (game.cast.stage === 'idle') {
      if (isCreelFull(game.economy)) {
        const canExpand = Boolean(getNextUpgradeTier(game.economy, 'creel'));
        spawnCelebrationBanner(
          game.particles,
          'CREEL FULL!',
          canExpand ? 'Upgrade Creel in [B] Shop or Press [P] to Finish Shift' : 'Grand Vault full — Press [P] to Finish Shift at Dawn',
          '#ff7466',
          2.4,
        );
        return;
      }
      // Optional click directly on lake water selects that zone automatically
      if (clickX !== null && clickY !== null && clickY > HORIZON_Y && clickY < 640 && clickX > 340) {
        for (const z of DEPTH_ZONES) {
          if (clickX >= z.minX - 20 && clickX <= z.maxX + 20) {
            game.selectedZoneId = z.id;
            break;
          }
        }
      }
      startCastCharge(game.cast, game.selectedZoneId);
    }
  }

  function handlePrimaryUp() {
    game.reeling = false;
    if (game.screen !== 'playing') return;

    if (game.cast.stage === 'charging') {
      const zone = getZoneById(game.selectedZoneId);
      const rodTip = computeRodTip(game.cast, game.fight, game.elapsed);
      const res = releaseCast(game.cast, zone, rodTip, game.rng);
      if (res.launched) {
        game.audio.playCast(res.perfectCast);
        if (res.perfectCast) {
          spawnFloatingPopup(game.particles, rodTip.x + 70, rodTip.y - 24, 'PERFECT CAST!', 'Faster & rarer bite', '#ffd84d', 0.95);
        }
      }
    }
  }

  function findButtonAt(x, y) {
    for (let i = game.uiButtons.length - 1; i >= 0; i--) {
      const b = game.uiButtons[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        return b;
      }
    }
    return null;
  }

  function handleCanvasClick(x, y) {
    const btn = findButtonAt(x, y);
    if (!btn) return false;
    if (btn.id === 'cast_button') return false;
    const actions = {
      start_game: startShift,
      open_shop: () => toggleOverlay('shop'),
      open_log: () => toggleOverlay('log'),
      close_overlay: () => { game.screen = 'playing'; },
      toggle_pause: togglePause,
      resume_game: togglePause,
      toggle_mute: toggleMute,
      restart_game: () => restartNewDay(),
      end_shift_now: finishShiftAtDawn,
      dismiss_catch: () => { game.catchCard = null; game.catchCardTimer = 0; },
    };
    if (actions[btn.id]) actions[btn.id]();
    else if (btn.id.startsWith('zone_')) selectZone(btn.id.slice(5));
    else if (btn.id.startsWith('buy_')) buyCategory(btn.id.slice(4));
    return true;
  }

  function step(dt) {
    const clampedDt = Number.isFinite(dt) ? Math.min(0.05, Math.max(0, dt)) : 0;

    // Always animate ambient lake & weather gently (except hard pause)
    if (game.screen !== 'paused') {
      game.elapsed += clampedDt;
      updateWeather(game.weather, clampedDt, game.timeProgress, game.rng);
      updateLake(game.lake, clampedDt, game.weather, game.cast.bobber, game.rng);
      updateParticles(game.particles, clampedDt);
      updateCombo(game.combo, clampedDt);
    }

    if (game.screen !== 'playing') return;

    // Advance shift clock
    const shiftDuration = getShiftDurationSeconds();
    game.shiftElapsed += clampedDt;
    // Advance incrementally (not shiftElapsed/duration) so buying a Lantern, which lengthens
    // the shift, slows the clock from now on instead of making it jump backwards.
    game.timeProgress = Math.min(1, game.timeProgress + (clampedDt / shiftDuration) * 0.94);

    if (game.catchCard) {
      game.catchCardTimer -= clampedDt;
      if (game.catchCardTimer <= 0) {
        game.catchCard = null;
      }
    }

    // End shift at dawn once no fight is actively in progress
    if (game.timeProgress >= 1 && (!game.fight || game.fight.outcome)) {
      finishShiftAtDawn();
      return;
    }

    // Update fight OR cast simulation
    if (game.fight && !game.fight.outcome) {
      const lineTier = getUpgradeTier(game.economy, 'line');
      if (game.reeling) {
        game.audio.playReelTick(game.fight.tension);
      }
      const events = updateFight(game.fight, clampedDt, game.reeling, lineTier, game.rng);
      handleFightEvents(events);
    } else {
      const activeZoneId = game.cast.stage === 'idle' ? game.selectedZoneId : game.cast.zoneId;
      const zone = getZoneById(activeZoneId);
      const baitTier = getUpgradeTier(game.economy, 'bait');
      const weatherInfo = getWeatherInfo(game.weather);
      const events = updateCastSimulation(game.cast, clampedDt, {
        zone,
        baitTier,
        weatherInfo,
        timeProgress: game.timeProgress,
        rng: game.rng,
      });
      handleCastEvents(events);
    }
  }

  function handleCastEvents(events) {
    for (const ev of events) {
      if (ev.type === 'splash_land') {
        game.audio.playSplash(false);
        spawnWaterRipple(game.lake, ev.x, ev.y, 48, '#fff4cf', 58);
        spawnSplashBurst(game.particles, ev.x, ev.y, 12, 0.72, undefined, game.rng);
      } else if (ev.type === 'nibble') {
        game.audio.playNibble();
        spawnWaterRipple(game.lake, ev.x, ev.y, 26, '#c8e8ff', 42);
      } else if (ev.type === 'bite') {
        game.audio.playBite();
        spawnWaterRipple(game.lake, ev.x, ev.y, 62, '#ffd84d', 78);
        spawnSplashBurst(game.particles, ev.x, ev.y, 16, 0.9, ['#ffffff', '#ffd84d', '#8eeaff'], game.rng);
      } else if (ev.type === 'bite_missed') {
        const hadCombo = resetCombo(game.combo, 'missed');
        spawnFloatingPopup(game.particles, ev.x, ev.y - 24, 'GOT AWAY!', hadCombo ? 'Combo streak reset' : 'Strike faster on the plunge', '#ff8c7a', 0.88);
      }
    }
  }

  function handleFightEvents(events) {
    for (const ev of events) {
      if (ev.type === 'breach_start') {
        game.audio.playSplash(true);
        spawnSplashBurst(game.particles, ev.x, ev.y, 24, 1.25, ['#ffffff', '#ffe58f', '#8eeaff'], game.rng);
        spawnWaterRipple(game.lake, ev.x, ev.y, 68, '#ffe699', 68);
      } else if (ev.type === 'breach_splash') {
        game.audio.playSplash(true);
        spawnSplashBurst(game.particles, ev.x, ev.y, 18, 1.0, undefined, game.rng);
      } else if (ev.type === 'fight_wake') {
        spawnWaterRipple(game.lake, ev.x, ev.y, ev.behavior === 'resting' ? 28 : 44, ev.behavior === 'running' ? '#9cf4ff' : '#ffe8ad', 56);
        if (ev.behavior !== 'resting') spawnSplashBurst(game.particles, ev.x, ev.y, 4, 0.55, undefined, game.rng);
      } else if (ev.type === 'line_snapped' || ev.type === 'fish_escaped') {
        const snapped = ev.type === 'line_snapped';
        if (snapped) game.audio.playSnap();
        else game.audio.playSplash(false);
        const hadCombo = resetCombo(game.combo, snapped ? 'snapped' : 'escaped');
        const sub = hadCombo ? 'Combo streak reset' : snapped ? 'Release in the red zone' : ev.reason === 'slack' ? 'Keep line taut' : 'Ran past max line';
        spawnFloatingPopup(game.particles, ev.x, ev.y - 36, snapped ? 'LINE SNAPPED!' : 'FISH ESCAPED!', sub, snapped ? '#ff5252' : '#ff9268', snapped ? 1.05 : 1.0);
        game.fight = null;
        game.reeling = false;
      } else if (ev.type === 'fish_landed') {
        const f = game.fight;
        const comboRes = recordComboCatch(game.combo, f.perfectStrike);
        const catchRes = recordCatch(game.economy, {
          species: f.species, weight: f.weight, weightRatio: f.weightRatio, trophy: f.trophy,
          comboMultiplier: comboRes.multiplier, perfectStrike: f.perfectStrike,
          timeClock: formatShiftClock(game.timeProgress), isNight: game.timeProgress >= 0.35 && game.timeProgress <= 0.85,
        });
        game.audio.playCatch(f.species.rarity, comboRes.multiplier);
        game.audio.playCoin();
        spawnGoldenSparkles(game.particles, 320, 380, f.species.legendary ? 42 : 24, '#ffd84d', game.rng);
        spawnSplashBurst(game.particles, ev.x, ev.y, 20, 1.0, undefined, game.rng);
        spawnFloatingPopup(game.particles, 360, 350, `+${catchRes.value}g`, `${f.weight.toFixed(1)} kg · x${comboRes.multiplier}`, '#ffd84d', 1.16);

        if (f.species.legendary) {
          spawnCelebrationBanner(game.particles, '★ LEGENDARY CATCH! ★', `${f.species.name} (${f.weight.toFixed(1)} kg)`, '#ffe05c', 3.0);
        } else if (catchRes.completedGoals.length > 0) {
          const g = catchRes.completedGoals[0];
          spawnCelebrationBanner(game.particles, 'DAILY GOAL COMPLETE!', `${g.label} · +${g.reward}g bonus`, '#56f2a6', 2.6);
        } else if (catchRes.isNewSpecies) {
          spawnCelebrationBanner(game.particles, 'NEW SPECIES LOGGED!', `${f.species.name} added to album`, '#64f0d0', 2.2);
        }
        game.catchCard = catchRes;
        game.catchCardTimer = 2.6;
        game.fight = null;
        game.reeling = false;
      }
    }
  }

  function render(ctx) {
    const lanternTier = getUpgradeTier(game.economy, 'lantern');
    const lineTier = getUpgradeTier(game.economy, 'line');
    const skyInfo = renderSky(ctx, { timeProgress: game.timeProgress, elapsed: game.elapsed, weather: game.weather });
    game.lastRodTip = renderLakeScene(ctx, { ...game, lanternTier, lineTier }, skyInfo);
    game.uiButtons = renderHudAndOverlays(ctx, { ...game, lineTier });
  }

  return {
    state: game,
    audio: audioEngine,
    step,
    render,
    startShift,
    selectZone,
    toggleOverlay,
    togglePause,
    toggleMute,
    restartNewDay,
    buyCategory,
    finishShiftAtDawn,
    handlePrimaryDown,
    handlePrimaryUp,
    handleCanvasClick,
    findButtonAt,
  };
}
