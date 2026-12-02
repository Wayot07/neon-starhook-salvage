// STARHOOK — Salvage Rush: all sound is synthesised with WebAudio, no
// audio files. Created lazily on the first user gesture so browsers allow it;
// screenshot mode never creates one.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.16;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, dur, type, vol, slideTo, delay = 0) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, lowpass) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  return {
    unlock() {
      ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    setMuted(value) {
      muted = value;
    },
    isMuted() {
      return muted;
    },
    // Hook fired: a short rising zap.
    fire() {
      tone(520, 0.12, 'square', 0.25, 1400);
    },
    // Shard reeled in: a chime that climbs with the combo.
    grab(combo) {
      const base = 520 + Math.min(combo, 8) * 55;
      tone(base, 0.1, 'sine', 0.4);
      tone(base * 1.5, 0.14, 'sine', 0.35, undefined, 0.06);
    },
    // Hook missed and came back empty: a dull tick.
    miss() {
      tone(180, 0.08, 'triangle', 0.2, 120);
    },
    // Ship hit a mine or an eel: noise burst + low thud.
    hit() {
      noise(0.35, 0.5, 900);
      tone(110, 0.3, 'sawtooth', 0.35, 40);
    },
    // Eel hooked and destroyed.
    eelPop() {
      tone(300, 0.16, 'sawtooth', 0.3, 900);
      noise(0.18, 0.3, 2400);
    },
    // Power-up collected.
    power() {
      tone(660, 0.1, 'sine', 0.35);
      tone(880, 0.12, 'sine', 0.35, undefined, 0.08);
      tone(1320, 0.18, 'sine', 0.3, undefined, 0.16);
    },
    // Wave cleared: a little fanfare.
    waveClear() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.16, 'triangle', 0.35, undefined, i * 0.09));
    },
    // Game over: a slow descending line.
    gameOver() {
      [392, 330, 262, 196].forEach((f, i) => tone(f, 0.28, 'triangle', 0.3, undefined, i * 0.18));
    },
  };
}
