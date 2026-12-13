// All sound is synthesised with WebAudio — no audio files, no network. A
// splash is filtered noise, a bite is a plip, the reel clicks, a catch lands
// with a little fanfare and a snapped line with a dry crack. Everything starts
// on the first user gesture, as browsers require.

let context = null;
let muted = false;
let waveGain = null;

function ensure() {
  if (context) {
    if (context.state === 'suspended') void context.resume();
    return context;
  }
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return null;
  context = new AudioContext();
  // The coast itself: a slow, quiet loop of filtered noise, like surf.
  const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  const noise = context.createBufferSource();
  noise.buffer = buffer;
  noise.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 320;
  waveGain = context.createGain();
  waveGain.gain.value = 0.035;
  const lfo = context.createOscillator();
  lfo.frequency.value = 0.12;
  const lfoGain = context.createGain();
  lfoGain.gain.value = 0.02;
  lfo.connect(lfoGain);
  lfoGain.connect(waveGain.gain);
  noise.connect(filter);
  filter.connect(waveGain);
  waveGain.connect(context.destination);
  noise.start();
  lfo.start();
  return context;
}

function tone(freq, time, duration, type, volume) {
  if (!context || muted) return;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, time);
  gain.gain.setValueAtTime(volume, time);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
  osc.connect(gain);
  gain.connect(context.destination);
  osc.start(time);
  osc.stop(time + duration);
}

function noiseBurst(duration, filterFreq, volume) {
  if (!context || muted) return;
  const buffer = context.createBuffer(1, Math.floor(context.sampleRate * duration), context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const gain = context.createGain();
  gain.gain.value = volume;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(context.destination);
  source.start();
}

export function createAudio() {
  return {
    /** Call on any user gesture: unlocks the audio context. */
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      if (waveGain) waveGain.gain.value = muted ? 0 : 0.035;
      return muted;
    },
    isMuted() {
      return muted;
    },
    splash() {
      if (!ensure()) return;
      noiseBurst(0.35, 900, 0.5);
    },
    plip() {
      if (!ensure()) return;
      const t = context.currentTime;
      tone(880, t, 0.12, 'sine', 0.25);
      tone(1320, t + 0.08, 0.14, 'sine', 0.2);
    },
    hook() {
      if (!ensure()) return;
      const t = context.currentTime;
      tone(520, t, 0.1, 'triangle', 0.3);
      tone(780, t + 0.07, 0.12, 'triangle', 0.25);
    },
    reelTick() {
      if (!ensure() || muted) return;
      tone(2400 + Math.random() * 400, context.currentTime, 0.03, 'square', 0.05);
    },
    catchFanfare() {
      if (!ensure()) return;
      const t = context.currentTime;
      [523, 659, 784, 1047].forEach((freq, i) => tone(freq, t + i * 0.09, 0.22, 'triangle', 0.28));
    },
    snap() {
      if (!ensure()) return;
      noiseBurst(0.12, 2600, 0.6);
    },
    escape() {
      if (!ensure()) return;
      const t = context.currentTime;
      tone(392, t, 0.18, 'sine', 0.2);
      tone(262, t + 0.15, 0.3, 'sine', 0.2);
    },
    dayEnd() {
      if (!ensure()) return;
      const t = context.currentTime;
      [392, 494, 587].forEach((freq, i) => tone(freq, t + i * 0.14, 0.3, 'sine', 0.2));
    },
    click() {
      if (!ensure()) return;
      tone(1200, context.currentTime, 0.05, 'square', 0.12);
    },
    buy() {
      if (!ensure()) return;
      const t = context.currentTime;
      tone(988, t, 0.1, 'triangle', 0.25);
      tone(1319, t + 0.08, 0.16, 'triangle', 0.25);
    },
  };
}
