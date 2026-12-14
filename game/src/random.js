// Deterministic PRNG (Mulberry32) and sampling helpers for reproducible seeds and screenshots.

export function normalizeSeed(rawSeed) {
  const parsed = Number.parseInt(String(rawSeed ?? '1'), 10);
  if (!Number.isFinite(parsed) || parsed === 0) return 1;
  return (parsed >>> 0) || 1;
}

export function createRng(seed = 1) {
  let state = normalizeSeed(seed);

  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function range(min, max) {
    return min + next() * (max - min);
  }

  function int(min, max) {
    return Math.floor(range(min, max + 1));
  }

  function chance(probability) {
    return next() < probability;
  }

  function pick(items) {
    if (!items.length) return null;
    return items[Math.floor(next() * items.length)];
  }

  function weightedPick(entries) {
    let total = 0;
    for (const entry of entries) {
      total += Math.max(0, entry.weight);
    }
    if (total <= 0) return entries[0]?.item ?? null;
    let roll = next() * total;
    for (const entry of entries) {
      roll -= Math.max(0, entry.weight);
      if (roll <= 0) return entry.item;
    }
    return entries[entries.length - 1]?.item ?? null;
  }

  function getState() {
    return state;
  }

  return { next, range, int, chance, pick, weightedPick, getState };
}
