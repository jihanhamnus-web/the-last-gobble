// Procedural Web Audio synthesizer for SFX and adaptive chase percussion.
// Runs completely offline with zero audio asset files.

const CHASE_SCALE = [110, 130.8, 146.8, 164.8, 110, 196];

export function createAudio() {
  let ac = null;
  let masterGain = null;
  let pulseGain = null;
  let dangerMode = false;
  let muted = false;
  let tickCount = 0;
  let nextBeatAt = 0;
  let beatIdx = 0;

  function bootContext() {
    if (ac || muted) return ac;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    try {
      ac = new AudioCtor();
      masterGain = ac.createGain();
      masterGain.gain.value = 0.5;
      masterGain.connect(ac.destination);

      pulseGain = ac.createGain();
      pulseGain.gain.value = 0.16;
      pulseGain.connect(masterGain);

      nextBeatAt = ac.currentTime + 0.1;
    } catch {
      ac = null;
    }
    return ac;
  }

  function applyEnvelope(gainParam, startT, attack, peak, decay) {
    gainParam.setValueAtTime(0.0001, startT);
    gainParam.linearRampToValueAtTime(peak, startT + attack);
    gainParam.exponentialRampToValueAtTime(0.0001, startT + attack + decay);
  }

  function playTone(fStart, fEnd, duration, wave, peak, offset = 0, targetBus = null) {
    const ctx = bootContext();
    if (!ctx) return;
    const t0 = ctx.currentTime + offset;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(fStart, t0);
    if (fEnd && fEnd !== fStart) {
      osc.frequency.exponentialRampToValueAtTime(fEnd, t0 + duration);
    }
    applyEnvelope(g.gain, t0, 0.008, peak, duration);
    osc.connect(g);
    g.connect(targetBus || masterGain);
    osc.start(t0);
    osc.stop(t0 + duration + 0.05);
  }

  function playNoise(duration, peak, cutoffHz, offset = 0, filterKind = 'bandpass', targetBus = null) {
    const ctx = bootContext();
    if (!ctx) return;
    const t0 = ctx.currentTime + offset;
    const samples = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, samples, ctx.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < samples; i += 1) channel[i] = Math.random() * 2 - 1;

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterKind;
    filter.frequency.value = cutoffHz;

    const g = ctx.createGain();
    applyEnvelope(g.gain, t0, 0.005, peak, duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(targetBus || masterGain);
    src.start(t0);
  }

  function schedulePulse(zoneIndex) {
    const ctx = bootContext();
    if (!ctx || muted) return;
    const bpm = 112 + zoneIndex * 12 + (dangerMode ? 16 : 0);
    const stepLen = 30 / bpm;

    while (nextBeatAt < ctx.currentTime + 0.25) {
      const freq = CHASE_SCALE[beatIdx % CHASE_SCALE.length];
      const when = nextBeatAt - ctx.currentTime;
      playTone(freq, freq, stepLen * 0.9, 'triangle', beatIdx % 4 === 0 ? 0.5 : 0.3, when, pulseGain);
      if (beatIdx % 2 === 1) {
        playNoise(0.03, 0.12, 6000, when, 'highpass', pulseGain);
      }
      nextBeatAt += stepLen;
      beatIdx += 1;
    }
  }

  return {
    resume() {
      const ctx = bootContext();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    setDanger(active) {
      dangerMode = active;
    },
    update(zoneIndex) {
      if (!ac || muted) return;
      tickCount += 1;
      if (tickCount % 6 === 0) schedulePulse(zoneIndex);
    },
    gobble() {
      playTone(220, 140, 0.12, 'sawtooth', 0.25);
      playTone(330, 180, 0.1, 'square', 0.12, 0.1);
    },
    flap() {
      playNoise(0.08, 0.2, 900);
    },
    jump() {
      playTone(300, 620, 0.16, 'sine', 0.3);
    },
    land() {
      playNoise(0.07, 0.25, 300, 0, 'lowpass');
    },
    dash() {
      playNoise(0.3, 0.35, 1400);
      playTone(500, 900, 0.25, 'sine', 0.2);
    },
    chime(combo) {
      const pitch = 660 + Math.min(combo, 12) * 40;
      playTone(pitch, pitch, 0.12, 'sine', 0.25);
      playTone(pitch * 1.5, pitch * 1.5, 0.16, 'sine', 0.18, 0.07);
    },
    power() {
      playTone(520, 780, 0.12, 'triangle', 0.3);
      playTone(780, 1040, 0.18, 'triangle', 0.25, 0.1);
    },
    hit() {
      playNoise(0.2, 0.5, 500, 0, 'lowpass');
      playTone(220, 90, 0.3, 'sawtooth', 0.3);
    },
    lunge() {
      playTone(180, 120, 0.35, 'sawtooth', 0.3);
      playNoise(0.25, 0.2, 700);
    },
    zone() {
      playTone(392, 392, 0.12, 'triangle', 0.25);
      playTone(523, 523, 0.2, 'triangle', 0.25, 0.12);
    },
    caught() {
      playTone(330, 110, 0.7, 'sawtooth', 0.35);
      playTone(165, 82, 0.9, 'square', 0.2, 0.1);
    },
    fanfare() {
      const notes = [523, 659, 784, 1047, 784, 1047];
      notes.forEach((f, idx) => playTone(f, f, 0.22, 'triangle', 0.3, idx * 0.13));
      playNoise(0.6, 0.15, 5000, 0.5, 'highpass');
    },
    ui() {
      playTone(660, 660, 0.07, 'sine', 0.2);
    },
  };
}
