// Dynamic shift weather system (calm, breeze, aurora, rain) with bite and rarity modifiers.

export const WEATHER_TYPES = {
  calm: { id: 'calm', label: 'CALM GLASS', icon: 'calm', biteMult: 1.0, rarityMult: 1.0, windSpeed: 0.3, waveAmp: 0.55, color: '#7be3ff', desc: 'Mirror-smooth ripples · steady bites' },
  breeze: { id: 'breeze', label: 'GOLDEN BREEZE', icon: 'breeze', biteMult: 1.16, rarityMult: 1.08, windSpeed: 1.35, waveAmp: 1.0, color: '#ffd166', desc: '+16% bite rate · drifting fireflies' },
  aurora: { id: 'aurora', label: 'AURORA TIDE', icon: 'aurora', biteMult: 1.12, rarityMult: 1.38, windSpeed: 0.65, waveAmp: 0.75, color: '#5effc8', desc: '+38% rare & legendary odds' },
  rain: { id: 'rain', label: 'SILVER RAIN', icon: 'rain', biteMult: 1.28, rarityMult: 1.14, windSpeed: 1.6, waveAmp: 1.3, color: '#8db8ff', desc: '+28% bite rate · heavy feeders active' },
};

export function createWeatherSystem(rng) {
  const state = {
    current: 'calm',
    previous: 'calm',
    transition: 1,
    timer: 38 + rng.range(0, 18),
    auroraStrength: 0,
    rainStrength: 0,
    windPhase: 0,
    raindrops: [],
    fireflies: [],
  };

  for (let i = 0; i < 24; i++) {
    state.fireflies.push({
      x: rng.range(120, 1220),
      y: rng.range(180, 480),
      phase: rng.range(0, Math.PI * 2),
      speed: rng.range(0.5, 1.3),
      size: rng.range(1.6, 3.2),
    });
  }

  for (let i = 0; i < 95; i++) {
    state.raindrops.push({
      x: rng.range(0, 1340),
      y: rng.range(0, 720),
      speed: rng.range(460, 680),
      len: rng.range(12, 22),
    });
  }

  return state;
}

export function setWeatherImmediate(weather, id) {
  const valid = WEATHER_TYPES[id] ? id : 'calm';
  weather.current = valid;
  weather.previous = valid;
  weather.transition = 1;
  weather.auroraStrength = valid === 'aurora' ? 1 : 0;
  weather.rainStrength = valid === 'rain' ? 1 : 0;
}

export function updateWeather(weather, dt, timeProgress, rng) {
  weather.windPhase += dt * (WEATHER_TYPES[weather.current].windSpeed * 1.4);
  weather.transition = Math.min(1, weather.transition + dt * 0.45);
  weather.timer -= dt;

  if (weather.timer <= 0) {
    weather.previous = weather.current;
    weather.current = pickNextWeather(rng, weather.current, timeProgress);
    weather.transition = 0;
    weather.timer = 42 + rng.range(0, 22);
  }

  const targetAurora = weather.current === 'aurora' ? 1 : timeProgress > 0.46 && timeProgress < 0.78 ? 0.35 : 0;
  const targetRain = weather.current === 'rain' ? 1 : 0;
  weather.auroraStrength += (targetAurora - weather.auroraStrength) * Math.min(1, dt * 1.2);
  weather.rainStrength += (targetRain - weather.rainStrength) * Math.min(1, dt * 1.8);

  if (weather.rainStrength > 0.02) {
    for (const drop of weather.raindrops) {
      drop.x -= drop.speed * 0.24 * dt;
      drop.y += drop.speed * dt;
      if (drop.y > 720) {
        drop.y = -20;
        drop.x = rng.range(80, 1420);
      }
      if (drop.x < -30) drop.x = 1360;
    }
  }

  for (const fly of weather.fireflies) {
    fly.phase += dt * fly.speed;
    fly.x += Math.cos(fly.phase * 0.7) * 14 * dt;
    fly.y += Math.sin(fly.phase * 1.1) * 9 * dt;
    if (fly.x < 80) fly.x = 1230;
    if (fly.x > 1240) fly.x = 90;
  }
}

function pickNextWeather(rng, currentId, timeProgress) {
  const isNight = timeProgress >= 0.36 && timeProgress <= 0.84;
  const pool = [
    { item: 'calm', weight: currentId === 'calm' ? 10 : 28 },
    { item: 'breeze', weight: currentId === 'breeze' ? 10 : 28 },
    { item: 'rain', weight: currentId === 'rain' ? 8 : 22 },
    { item: 'aurora', weight: isNight ? (currentId === 'aurora' ? 16 : 44) : 4 },
  ];
  return rng.weightedPick(pool);
}

export function getWeatherInfo(weather) {
  return WEATHER_TYPES[weather.current] || WEATHER_TYPES.calm;
}
