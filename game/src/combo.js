// Combo streak tracker (x1 to x5), Perfect Strike ignition, and value multiplier calculation.

export const MAX_COMBO_MULTIPLIER = 5;

export function createComboState() {
  return {
    streak: 0,
    multiplier: 1,
    bestStreak: 0,
    bestMultiplier: 1,
    flamePulse: 0,
    lastEvent: null,
  };
}

export function recordComboCatch(combo, perfectStrike = false) {
  combo.streak += 1;
  // A Perfect Strike on the first catch immediately ignites x2 combo heat!
  if (perfectStrike && combo.streak === 1) {
    combo.streak = 2;
  }
  combo.multiplier = Math.min(MAX_COMBO_MULTIPLIER, Math.max(1, combo.streak));
  combo.bestStreak = Math.max(combo.bestStreak, combo.streak);
  combo.bestMultiplier = Math.max(combo.bestMultiplier, combo.multiplier);
  combo.flamePulse = 1.0;
  combo.lastEvent = perfectStrike ? 'perfect_combo' : 'catch';
  return {
    streak: combo.streak,
    multiplier: combo.multiplier,
    coinMultiplier: getComboCoinMultiplier(combo.multiplier),
  };
}

export function resetCombo(combo, reason = 'lost') {
  const hadStreak = combo.streak >= 2;
  combo.streak = 0;
  combo.multiplier = 1;
  combo.flamePulse = 0;
  combo.lastEvent = reason;
  return hadStreak;
}

export function updateCombo(combo, dt) {
  if (combo.flamePulse > 0) {
    combo.flamePulse = Math.max(0, combo.flamePulse - dt * 1.4);
  }
}

export function getComboCoinMultiplier(multiplier) {
  // x1 -> 1.00, x2 -> 1.25, x3 -> 1.50, x4 -> 1.75, x5 -> 2.00
  return 1 + (Math.max(1, Math.min(MAX_COMBO_MULTIPLIER, multiplier)) - 1) * 0.25;
}
