// Coin ledger, catch log, species album, tackle shop upgrades, daily goals, shift grading, and localStorage best day.

import { GRADE_THRESHOLDS, SHOP_CATALOG, STORAGE_KEY } from './config.js';
import { getComboCoinMultiplier } from './combo.js';

export function createEconomyState(rng) {
  return {
    coins: 0,
    dayEarnings: 0,
    spentCoins: 0,
    catches: [],
    speciesBest: {}, // speciesId -> { count, maxWeight, bestValue, firstCaughtAt }
    upgrades: {
      bait: 1,
      line: 1,
      lantern: 1,
      creel: 1,
    },
    goals: createDailyGoals(rng),
    bestDay: loadBestDay(),
    newBestDay: false,
  };
}

function createDailyGoals(rng) {
  const catchTarget = rng.pick([7, 8, 9]);
  const earnTarget = rng.pick([550, 650, 750]);
  const thirdGoal = rng.pick([
    { id: 'rare4', label: 'Catch a 4★+ Fish', type: 'rarity', target: 4, reward: 120 },
    { id: 'combo4', label: 'Reach x4 Combo', type: 'combo', target: 4, reward: 110 },
    { id: 'species5', label: 'Log 5 Species', type: 'species', target: 5, reward: 115 },
  ]);

  return [
    { id: 'catches', label: `Land ${catchTarget} Fish`, type: 'catches', target: catchTarget, progress: 0, done: false, reward: 95 },
    { id: 'earnings', label: `Earn ${earnTarget}g`, type: 'earnings', target: earnTarget, progress: 0, done: false, reward: 110 },
    { ...thirdGoal, progress: 0, done: false },
  ];
}

export function getUpgradeTier(economy, category) {
  const catalog = SHOP_CATALOG[category];
  if (!catalog) return null;
  const level = economy.upgrades[category] || 1;
  return catalog.tiers[Math.min(catalog.tiers.length - 1, Math.max(0, level - 1))];
}

export function getNextUpgradeTier(economy, category) {
  const catalog = SHOP_CATALOG[category];
  if (!catalog) return null;
  const level = economy.upgrades[category] || 1;
  if (level >= catalog.tiers.length) return null;
  return catalog.tiers[level];
}

export function canAffordUpgrade(economy, category) {
  const next = getNextUpgradeTier(economy, category);
  return Boolean(next && economy.coins >= next.cost);
}

export function purchaseUpgrade(economy, category) {
  const next = getNextUpgradeTier(economy, category);
  if (!next) return { ok: false, reason: 'maxed' };
  if (economy.coins < next.cost) return { ok: false, reason: 'funds', needed: next.cost - economy.coins };
  economy.coins -= next.cost;
  economy.spentCoins += next.cost;
  economy.upgrades[category] = next.level;
  return { ok: true, tier: next, category };
}

export function getCreelCapacity(economy) {
  return getUpgradeTier(economy, 'creel').capacity;
}

export function isCreelFull(economy) {
  return economy.catches.length >= getCreelCapacity(economy);
}

export function calculateCatchValue(species, weightInfo, { comboMultiplier, perfectStrike, creelBonus, lanternNightBonus, isNight }) {
  const safeRatio = Number.isFinite(weightInfo?.ratio) ? Math.max(0, Math.min(1, weightInfo.ratio)) : 0;
  const weightMult = 0.85 + safeRatio * 0.55;
  const comboMult = getComboCoinMultiplier(comboMultiplier);
  const strikeMult = perfectStrike ? 1.35 : 1.0;
  const creelMult = 1 + (creelBonus || 0);
  const nightMult = isNight ? 1 + (lanternNightBonus || 0) : 1.0;
  const raw = species.baseValue * weightMult * comboMult * strikeMult * creelMult * nightMult;
  return Math.max(10, Math.round(Number.isFinite(raw) ? raw : species.baseValue));
}

export function recordCatch(economy, { species, weight, weightRatio, trophy, comboMultiplier, perfectStrike, timeClock, isNight }) {
  const creelTier = getUpgradeTier(economy, 'creel');
  const lanternTier = getUpgradeTier(economy, 'lantern');

  const value = calculateCatchValue(species, { ratio: weightRatio }, {
    comboMultiplier,
    perfectStrike,
    creelBonus: creelTier.valueBonus,
    lanternNightBonus: lanternTier.nightValueBonus,
    isNight,
  });

  const isNewSpecies = !economy.speciesBest[species.id];
  const prev = economy.speciesBest[species.id];
  const isPersonalRecord = Boolean(prev && weight > prev.maxWeight);

  economy.speciesBest[species.id] = {
    count: (prev?.count || 0) + 1,
    maxWeight: Math.max(prev?.maxWeight || 0, weight),
    bestValue: Math.max(prev?.bestValue || 0, value),
  };

  const entry = {
    index: economy.catches.length + 1, speciesId: species.id, name: species.name, rarity: species.rarity,
    zone: species.zone, weight, trophy, value, comboMultiplier, perfectStrike, timeClock, isNewSpecies,
    legendary: Boolean(species.legendary),
  };
  economy.catches.push(entry);
  economy.coins += value;
  economy.dayEarnings += value;
  return { entry, value, isNewSpecies, isPersonalRecord, completedGoals: evaluateGoals(economy, comboMultiplier) };
}

function finishGoal(economy, goal, newlyCompleted) {
  if (!goal.done && goal.progress >= goal.target) {
    goal.done = true;
    economy.coins += goal.reward;
    economy.dayEarnings += goal.reward;
    newlyCompleted.push(goal);
  }
}

export function evaluateGoals(economy, currentComboMult = 1) {
  const newlyCompleted = [];
  const uniqueSpeciesCount = Object.keys(economy.speciesBest).length;
  const maxRarityCaught = economy.catches.reduce((m, c) => Math.max(m, c.rarity), 0);

  for (const goal of economy.goals) {
    if (goal.type === 'catches') goal.progress = economy.catches.length;
    else if (goal.type === 'earnings') goal.progress = economy.dayEarnings;
    else if (goal.type === 'rarity') goal.progress = maxRarityCaught;
    else if (goal.type === 'combo') goal.progress = Math.max(goal.progress, currentComboMult);
    else if (goal.type === 'species') goal.progress = uniqueSpeciesCount;
    finishGoal(economy, goal, newlyCompleted);
  }

  // Re-check earnings goal in case another goal bonus pushed earnings across the threshold
  for (const goal of economy.goals) {
    if (goal.type === 'earnings') {
      goal.progress = economy.dayEarnings;
      finishGoal(economy, goal, newlyCompleted);
    }
  }
  return newlyCompleted;
}

export function getBestFishCatch(economy) {
  if (economy.catches.length === 0) return null;
  let best = economy.catches[0];
  for (const item of economy.catches) {
    const score = item.value + item.rarity * 45 + (item.legendary ? 250 : 0);
    const bestScore = best.value + best.rarity * 45 + (best.legendary ? 250 : 0);
    if (score > bestScore) best = item;
  }
  return best;
}

export function computeShiftGrade(economy, bestComboMultiplier = 1) {
  const uniqueSpecies = Object.keys(economy.speciesBest).length;
  const goalsDone = economy.goals.filter((g) => g.done).length;
  const score =
    economy.dayEarnings +
    economy.catches.length * 28 +
    uniqueSpecies * 48 +
    (bestComboMultiplier - 1) * 70 +
    goalsDone * 130;

  let current = GRADE_THRESHOLDS[GRADE_THRESHOLDS.length - 1];
  for (const tier of GRADE_THRESHOLDS) {
    if (score >= tier.minScore) {
      current = tier;
      break;
    }
  }

  const progressToS = Math.max(0, Math.min(1, score / GRADE_THRESHOLDS[0].minScore));
  return { score, grade: current.grade, label: current.label, color: current.color, progressToS, goalsDone, uniqueSpecies };
}

export function loadBestDay() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.dayEarnings !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveBestDayIfRecord(economy, bestComboMultiplier) {
  const gradeInfo = computeShiftGrade(economy, bestComboMultiplier);
  const current = {
    dayEarnings: economy.dayEarnings,
    catches: economy.catches.length,
    grade: gradeInfo.grade,
    score: gradeInfo.score,
    bestCombo: bestComboMultiplier,
  };
  const prev = economy.bestDay;
  if (
    !prev
    || current.score > (prev.score || 0)
    || (current.score === (prev.score || 0) && current.dayEarnings > (prev.dayEarnings || 0))
  ) {
    economy.bestDay = current;
    economy.newBestDay = true;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
      }
    } catch {
      // Ignore storage errors in private/offline contexts
    }
    return true;
  }
  economy.newBestDay = false;
  return false;
}
