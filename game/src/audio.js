// Synthesized WebAudio sound effects for BLOOMHOLLOW. No external audio, no background music.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let noiseBuffer = null;

  function ensureContext() {
    if (muted) return null;
    if (ctx === null) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (noiseBuffer === null) {
      const length = Math.floor(ctx.sampleRate * 0.25);
      noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    }
    return ctx;
  }

  function tone(freq, endFreq, duration, type, volume, delay = 0) {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function noise(duration, filterFreq, q, volume, delay = 0) {
    const audio = ensureContext();
    if (!audio || !noiseBuffer) return;
    const now = audio.currentTime + delay;
    const src = audio.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(q, now);
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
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
    setMuted(next) {
      muted = Boolean(next);
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    playTill() {
      tone(150, 72, 0.11, 'triangle', 0.16);
      noise(0.1, 680, 1.4, 0.12, 0.01);
    },
    playSow() {
      tone(340, 520, 0.08, 'triangle', 0.12);
      tone(520, 680, 0.07, 'sine', 0.09, 0.045);
    },
    playWater() {
      noise(0.18, 1250, 1.8, 0.09);
      tone(420, 620, 0.07, 'sine', 0.08, 0.02);
      tone(560, 760, 0.07, 'sine', 0.07, 0.075);
      tone(490, 700, 0.08, 'sine', 0.06, 0.13);
    },
    playHarvest() {
      tone(523.25, 523.25, 0.14, 'triangle', 0.12, 0);
      tone(659.25, 659.25, 0.14, 'triangle', 0.12, 0.055);
      tone(783.99, 783.99, 0.22, 'sine', 0.13, 0.11);
    },
    playCoin() {
      tone(987.77, 987.77, 0.08, 'sine', 0.12, 0);
      tone(1318.51, 1318.51, 0.22, 'sine', 0.13, 0.06);
    },
    playDay() {
      tone(392.0, 392.0, 0.22, 'triangle', 0.09, 0);
      tone(493.88, 493.88, 0.22, 'triangle', 0.09, 0.08);
      tone(587.33, 587.33, 0.28, 'sine', 0.1, 0.16);
      tone(783.99, 783.99, 0.34, 'sine', 0.08, 0.24);
    },
    playClick() {
      tone(460, 360, 0.045, 'triangle', 0.07);
    },
    playBump() {
      tone(140, 105, 0.09, 'sine', 0.09);
    },
  };
}
