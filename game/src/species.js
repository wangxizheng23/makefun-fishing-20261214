// 12 original lake species with distinct silhouettes, patterns, fight styles, and habitat weights.

function makeSpecies(
  id, name, zone, rarity, minWeight, maxWeight, baseValue, biteWindow, perfectWindow,
  fightStyle, stamina, strength, shape, pattern, bodyColor, bellyColor, finColor,
  accentColor, glowColor, whiskers, favoredWeather, legendary = false,
) {
  return {
    id, name, zone, rarity, minWeight, maxWeight, baseValue, biteWindow, perfectWindow,
    fightStyle, stamina, strength, shape, pattern, bodyColor, bellyColor, finColor,
    accentColor, glowColor, whiskers, favoredWeather, legendary,
  };
}

export const SPECIES = [
  makeSpecies('sunscale-dace', 'Sunscale Dace', 'shallows', 1, 0.4, 1.6, 36, 1.55, 0.36, 'steady', 28, 0.62, 'sleek', 'shimmer', '#f8b948', '#fff0be', '#f2573d', '#ffe078', null, false, ['calm', 'breeze']),
  makeSpecies('lantern-perch', 'Lantern Perch', 'shallows', 1, 0.8, 2.8, 48, 1.45, 0.34, 'steady', 34, 0.72, 'deep', 'stripes', '#36c98e', '#f9e68d', '#ff7d3b', '#134e44', '#ffe36e', false, ['calm', 'breeze']),
  makeSpecies('copper-carp', 'Copper Carp', 'shallows', 2, 2.2, 6.4, 74, 1.38, 0.32, 'diver', 46, 0.86, 'plump', 'scales', '#d97236', '#f7ca88', '#b53d28', '#ffbe63', null, true, ['rain', 'calm']),
  makeSpecies('petal-koi', 'Petal Koi', 'shallows', 3, 1.8, 5.2, 118, 1.18, 0.28, 'thrasher', 54, 0.96, 'plump', 'spots', '#fff4e6', '#ffd9c2', '#ff4b5c', '#ff3d47', '#ffad5c', true, ['calm', 'aurora']),
  makeSpecies('marsh-pike', 'Marsh Pike', 'reeds', 2, 2.5, 7.6, 86, 1.24, 0.30, 'runner', 52, 0.95, 'torpedo', 'spots', '#4da86b', '#daf5c4', '#e08936', '#c9ff8a', null, false, ['breeze', 'calm']),
  makeSpecies('amber-bass', 'Amber Bass', 'reeds', 2, 2.0, 6.2, 92, 1.22, 0.29, 'thrasher', 56, 1.0, 'deep', 'stripes', '#e86f34', '#ffe094', '#ff3c59', '#7a2518', '#ffaa44', false, ['breeze', 'calm']),
  makeSpecies('velvet-catfish', 'Velvet Catfish', 'reeds', 3, 4.4, 12.8, 136, 1.28, 0.28, 'diver', 68, 1.12, 'catfish', 'mottled', '#56477a', '#b5a2db', '#8d6bd6', '#e8c4ff', '#b983ff', true, ['rain', 'aurora']),
  makeSpecies('moonfin-trout', 'Moonfin Trout', 'reeds', 3, 2.4, 6.9, 152, 1.08, 0.25, 'runner', 64, 1.1, 'sleek', 'spots', '#37b9d6', '#e8fbff', '#ff6ba8', '#ff96d0', '#72f6ff', false, ['aurora', 'breeze']),
  makeSpecies('indigo-walleye', 'Indigo Walleye', 'deep', 3, 3.6, 9.8, 164, 1.12, 0.26, 'diver', 72, 1.16, 'torpedo', 'stripes', '#3e52b8', '#bfd4ff', '#f5b83d', '#1d2769', '#ffe052', false, ['calm', 'rain']),
  makeSpecies('aurora-eel', 'Aurora Eel', 'deep', 4, 4.8, 13.4, 235, 0.96, 0.23, 'thrasher', 82, 1.26, 'ribbon', 'glowband', '#1fd6c1', '#b0fffa', '#e84ce0', '#7effa1', '#48ffe3', true, ['aurora']),
  makeSpecies('starlight-sturgeon', 'Starlight Sturgeon', 'deep', 4, 8.5, 22.0, 268, 1.02, 0.24, 'runner', 92, 1.34, 'sturgeon', 'scutes', '#4674c9', '#dbe9ff', '#78d9ff', '#f5faff', '#8cd8ff', true, ['rain', 'aurora']),
  makeSpecies('gilded-leviathan', 'Gilded Leviathan', 'deep', 5, 14.0, 32.0, 460, 0.88, 0.22, 'thrasher', 108, 1.46, 'leviathan', 'crown', '#ffb72b', '#fff3ba', '#ff4858', '#3f2885', '#ffe05c', true, ['aurora', 'breeze'], true),
];

export function getSpeciesById(id) {
  return SPECIES.find((s) => s.id === id) || SPECIES[0];
}

export function getSpeciesForZone(zoneId) {
  return SPECIES.filter((s) => s.zone === zoneId);
}

export function rollSpeciesForCast(rng, { zoneId, baitRarityBonus = 0, weatherId = 'calm', timeProgress = 0, perfectCast = false }) {
  const candidates = SPECIES.filter((s) => s.zone === zoneId || (zoneId === 'reeds' && (s.id === 'petal-koi' || s.id === 'indigo-walleye')));
  const nightBoost = timeProgress > 0.35 && timeProgress < 0.88 ? 0.28 : 0;
  const rarityLift = baitRarityBonus + nightBoost + (perfectCast ? 0.22 : 0);
  const baseWeights = { 1: 44, 2: 30, 3: 17, 4: 8, 5: 3.2 };

  const entries = candidates.map((sp) => {
    let weight = baseWeights[sp.rarity] || 10;
    if (sp.zone !== zoneId) weight *= 0.28;
    if (sp.rarity >= 3) weight *= 1 + rarityLift * (sp.rarity === 5 ? 1.45 : sp.rarity === 4 ? 1.15 : 0.65);
    if (sp.favoredWeather && sp.favoredWeather.includes(weatherId)) weight *= weatherId === 'aurora' ? 1.48 : 1.28;
    if (sp.legendary && weatherId === 'aurora') weight *= 1.4;
    return { item: sp, weight };
  });
  return rng.weightedPick(entries);
}

export function rollFishWeight(rng, species, perfectCast = false) {
  const skew = perfectCast ? 0.14 : 0;
  const t = Math.min(1, Math.pow(rng.next(), 1.15) + skew * rng.next());
  const weight = Math.round((species.minWeight + t * (species.maxWeight - species.minWeight)) * 10) / 10;
  const ratio = (weight - species.minWeight) / Math.max(0.1, species.maxWeight - species.minWeight);
  return { weight, ratio, trophy: ratio >= 0.78 };
}
