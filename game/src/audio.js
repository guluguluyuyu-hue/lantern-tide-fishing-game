// All sound is synthesized with WebAudio — no files, no network. Gentle harbour waves
// under everything, and small honest noises for cast, splash, nibble, bite, reel and coin.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let lastReelClick = 0;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    startWaves();
    return true;
  }

  function tone(freq, dur, type = 'sine', gain = 0.16, slideTo = null, delay = 0) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, filterFreq, gain = 0.14, type = 'lowpass', delay = 0) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(master);
    src.start(t0);
  }

  function startWaves() {
    const len = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02; // brown-ish
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const g = ctx.createGain();
    g.gain.value = 0.05;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.028;
    lfo.connect(lfoGain).connect(g.gain);
    src.connect(filter).connect(g).connect(master);
    src.start();
    lfo.start();
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    get muted() { return muted; },
    cast() { noise(0.32, 1600, 0.07, 'bandpass'); },
    splash(big = false) { noise(big ? 0.5 : 0.3, big ? 700 : 1100, big ? 0.2 : 0.12); },
    nibble() { tone(620, 0.09, 'sine', 0.07, 480); },
    bite() { tone(880, 0.16, 'triangle', 0.18); tone(1318, 0.22, 'triangle', 0.16, null, 0.09); },
    hook() { tone(330, 0.14, 'triangle', 0.16, 660); noise(0.2, 900, 0.1); },
    reelClick(tension) {
      const now = performance.now();
      if (now - lastReelClick < 95) return;
      lastReelClick = now;
      tone(1400 + tension * 900, 0.03, 'square', 0.025);
    },
    creak() { tone(120, 0.18, 'sawtooth', 0.03, 90); },
    snap() { noise(0.12, 3200, 0.22, 'highpass'); tone(220, 0.3, 'triangle', 0.14, 70); },
    escape() { tone(520, 0.35, 'sine', 0.12, 240); noise(0.3, 800, 0.1); },
    caught(rarity) {
      const base = [523, 587, 659, 784, 880][Math.min(4, rarity - 1)] ?? 523;
      [0, 4, 7, 12].forEach((semi, i) => tone(base * Math.pow(2, semi / 12), 0.34, 'triangle', 0.15, null, i * 0.1));
    },
    coin() { tone(1568, 0.1, 'square', 0.06); tone(2093, 0.22, 'square', 0.06, null, 0.07); },
    buy() { tone(784, 0.12, 'triangle', 0.12); tone(1047, 0.2, 'triangle', 0.12, null, 0.08); },
    denied() { tone(196, 0.18, 'triangle', 0.12, 147); },
    ui() { tone(700, 0.06, 'sine', 0.05); },
    dayEnd() { [392, 494, 587, 784].forEach((f, i) => tone(f, 0.5, 'triangle', 0.13, null, i * 0.16)); },
  };
}
