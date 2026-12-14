// Core constants, layout geometry, depth zones, upgrades, and grading curves for Gilded Tide.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

export const HORIZON_Y = 278;
export const DOCK_RIGHT_X = 248;
export const DOCK_DECK_Y = 446;
export const ANGLER_X = 186;
export const ANGLER_Y = 442;
export const LANTERN_X = 228;
export const LANTERN_Y = 362;

// Shift runs from 18:30 (1110 min) to 05:30 next morning (1770 min = 660 in-game minutes).
export const SHIFT_START_MINUTE = 18 * 60 + 30;
export const SHIFT_END_MINUTE = 29 * 60 + 30;
export const SHIFT_TOTAL_MINUTES = SHIFT_END_MINUTE - SHIFT_START_MINUTE; // 660 in-game mins
export const BASE_SHIFT_REAL_SECONDS = 240; // 4 minutes base shift; Lantern upgrades extend this.

export const TIME_PHASES = [
  { id: 'dusk', label: 'GOLDEN DUSK', start: 0.0, end: 0.24 },
  { id: 'twilight', label: 'TWILIGHT', start: 0.24, end: 0.44 },
  { id: 'night', label: 'AURORA NIGHT', start: 0.44, end: 0.80 },
  { id: 'predawn', label: 'PRE-DAWN', start: 0.80, end: 1.0 },
  { id: 'dawn', label: 'SUNRISE DAWN', start: 1.0, end: 1.1 },
];

export const DEPTH_ZONES = [
  { id: 'shallows', key: '1', name: 'SHALLOWS', depthLabel: '2–5m', hint: 'Fast bites · Calm water', minX: 390, maxX: 600, waterYMin: 408, waterYMax: 525, baseDistance: 64, biteSpeedMult: 1.22, color: '#52e0c4' },
  { id: 'reeds', key: '2', name: 'REED BEDS', depthLabel: '5–11m', hint: 'Ambush predators · Mid-tier', minX: 620, maxX: 880, waterYMin: 356, waterYMax: 472, baseDistance: 86, biteSpeedMult: 1.0, color: '#ffb84d' },
  { id: 'deep', key: '3', name: 'DEEP CHANNEL', depthLabel: '11–24m', hint: 'Rare & Legendary giants', minX: 900, maxX: 1185, waterYMin: 312, waterYMax: 432, baseDistance: 112, biteSpeedMult: 0.84, color: '#9b7bff' },
];

export const SHOP_CATALOG = {
  bait: {
    id: 'bait', name: 'LURE & BAIT', icon: 'lure',
    tiers: [
      { level: 1, label: 'River Worm', cost: 0, rarityBonus: 0, biteBonus: 1.0, desc: 'Standard lake bait' },
      { level: 2, label: 'Glow Grub', cost: 220, rarityBonus: 0.25, biteBonus: 1.14, desc: '+25% rare odds · faster bites' },
      { level: 3, label: 'Moon Minnow', cost: 520, rarityBonus: 0.55, biteBonus: 1.26, desc: '+55% rare odds · draws 4★' },
      { level: 4, label: 'Sovereign Lure', cost: 1050, rarityBonus: 0.95, biteBonus: 1.40, desc: '+95% rare & Legendary draw' },
    ],
  },
  line: {
    id: 'line', name: 'FISHING LINE', icon: 'line',
    tiers: [
      { level: 1, label: 'Hemp Twine', cost: 0, snapStart: 76, reelPower: 1.0, snapResist: 1.0, desc: 'Snap zone at 76% tension' },
      { level: 2, label: 'Braided Silk', cost: 240, snapStart: 80, reelPower: 1.14, snapResist: 1.25, desc: 'Snap zone 80% · +14% reel' },
      { level: 3, label: 'Moonwire', cost: 560, snapStart: 84, reelPower: 1.28, snapResist: 1.55, desc: 'Snap zone 84% · +28% reel' },
      { level: 4, label: 'Aegis Braid', cost: 1120, snapStart: 88, reelPower: 1.44, snapResist: 1.9, desc: 'Snap zone 88% · heavy drag' },
    ],
  },
  lantern: {
    id: 'lantern', name: 'DOCK LANTERN', icon: 'lantern',
    tiers: [
      { level: 1, label: 'Tallow Lamp', cost: 0, shiftBonusSec: 0, shadowGlow: 0.52, nightValueBonus: 0, desc: 'Base shift · dim shadows' },
      { level: 2, label: 'Brass Oil', cost: 200, shiftBonusSec: 35, shadowGlow: 0.72, nightValueBonus: 0.06, desc: '+35s night · clearer fish' },
      { level: 3, label: 'Prism Lamp', cost: 480, shiftBonusSec: 75, shadowGlow: 0.88, nightValueBonus: 0.14, desc: '+75s night · glowing deep' },
      { level: 4, label: 'Astral Beacon', cost: 960, shiftBonusSec: 120, shadowGlow: 1.0, nightValueBonus: 0.24, desc: '+120s · reveals Leviathan' },
    ],
  },
  creel: {
    id: 'creel', name: 'CATCH CREEL', icon: 'creel',
    tiers: [
      { level: 1, label: 'Wicker Basket', cost: 0, capacity: 8, valueBonus: 0, desc: 'Holds 8 fish' },
      { level: 2, label: 'Cedar Creel', cost: 180, capacity: 14, valueBonus: 0.08, desc: 'Holds 14 fish · +8% value' },
      { level: 3, label: 'Gilded Chest', cost: 440, capacity: 22, valueBonus: 0.16, desc: 'Holds 22 fish · +16% value' },
      { level: 4, label: 'Grand Vault', cost: 880, capacity: 36, valueBonus: 0.26, desc: 'Holds 36 fish · +26% value' },
    ],
  },
};

export const GRADE_THRESHOLDS = [
  { grade: 'S', minScore: 4200, label: 'MASTER OF THE TIDE', color: '#ffd84d' },
  { grade: 'A', minScore: 2400, label: 'SILVER ANGLER', color: '#58e8ff' },
  { grade: 'B', minScore: 1200, label: 'SEASONED HAND', color: '#6ee787' },
  { grade: 'C', minScore: 0, label: 'DOCK APPRENTICE', color: '#f3a26b' },
];

export const STORAGE_KEY = 'gilded_tide_best_day_v1';

export function getZoneById(zoneId) {
  return DEPTH_ZONES.find((z) => z.id === zoneId) || DEPTH_ZONES[0];
}

export function getTimePhase(progress) {
  for (const phase of TIME_PHASES) {
    if (progress < phase.end) return phase;
  }
  return TIME_PHASES[TIME_PHASES.length - 1];
}

export function formatShiftClock(progress) {
  const clamped = Math.max(0, Math.min(1, progress));
  const totalMinutes = Math.round(SHIFT_START_MINUTE + clamped * SHIFT_TOTAL_MINUTES);
  const hour24 = Math.floor(totalMinutes / 60) % 24;
  const minute = totalMinutes % 60;
  return `${String(hour24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}
