// Zero-dependency Web Audio synthesizer for cast, bite, splash, reel, coin, combo, snap, and dawn cues.

export function createAudioEngine() {
  let ctx = null;
  let muted = false;
  let lastReelClick = 0;

  function ensureContext() {
    if (muted) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) {
      try {
        ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone(freqStart, freqEnd, duration, type = 'sine', gainPeak = 0.14, delay = 0) {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.02, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playNoise(duration, filterFreq = 900, gainPeak = 0.16, delay = 0) {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime + delay;
    const length = Math.max(1, Math.floor(audio.sampleRate * duration));
    const buffer = audio.createBuffer(1, length, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = audio.createBufferSource();
    src.buffer = buffer;

    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(1.1, now);

    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(audio.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  return {
    unlock() {
      ensureContext();
    },
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    playCast(perfect = false) {
      playNoise(0.22, 1350, 0.12);
      playTone(260, perfect ? 640 : 480, 0.18, 'triangle', 0.1);
      if (perfect) playTone(784, 1046, 0.22, 'sine', 0.09, 0.06);
    },
    playSplash(heavy = false) {
      playNoise(heavy ? 0.34 : 0.18, heavy ? 680 : 1100, heavy ? 0.2 : 0.12);
      playTone(heavy ? 180 : 280, 82, heavy ? 0.2 : 0.11, 'sine', heavy ? 0.14 : 0.09);
    },
    playNibble() {
      playTone(440, 340, 0.08, 'sine', 0.08);
    },
    playBite() {
      playTone(620, 920, 0.12, 'triangle', 0.15);
      playTone(880, 1220, 0.14, 'sine', 0.12, 0.08);
    },
    playStrike(perfect = false) {
      if (perfect) {
        playTone(587.3, 880, 0.16, 'triangle', 0.15);
        playTone(880, 1174.6, 0.24, 'sine', 0.14, 0.07);
        playTone(1174.6, 1760, 0.28, 'sine', 0.1, 0.14);
      } else {
        playTone(420, 620, 0.12, 'triangle', 0.13);
      }
    },
    playReelTick(tension = 30) {
      const audio = ensureContext();
      if (!audio) return;
      const now = audio.currentTime;
      if (now - lastReelClick < 0.085) return;
      lastReelClick = now;
      const base = 240 + tension * 4.2;
      playTone(base, base * 1.12, 0.035, 'square', 0.035);
    },
    playSnap() {
      playTone(540, 120, 0.24, 'sawtooth', 0.16);
      playNoise(0.14, 1800, 0.12);
    },
    playCoin() {
      playTone(987.7, 987.7, 0.08, 'sine', 0.12);
      playTone(1318.5, 1318.5, 0.18, 'sine', 0.13, 0.07);
    },
    playCatch(rarity = 1, comboMult = 1) {
      const notes = rarity >= 4
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
        : [440, 554.37, 659.25, 880];
      notes.forEach((n, i) => {
        playTone(n, n, 0.22, 'triangle', 0.11, i * 0.07);
      });
      if (comboMult >= 3) {
        playTone(1046.5, 1567.98, 0.26, 'sine', 0.09, 0.26);
      }
    },
    playDawnWin() {
      const chord = [392, 493.88, 587.33, 783.99, 987.77];
      chord.forEach((n, i) => {
        playTone(n, n, 0.45, 'triangle', 0.1, i * 0.09);
      });
    },
  };
}
