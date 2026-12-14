// Synthesized sound for Ember Isles Tactics: every effect is built from
// WebAudio oscillators and noise, so the game ships no audio files and
// still clicks, clangs, whooshes and chimes entirely offline.

let context = null;
let muted = false;
let ambientNodes = null;

export function ensureAudio() {
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

export function setMuted(value) {
  muted = value;
  if (muted) stopAmbient();
}

export function isMuted() {
  return muted;
}

function tone({ freq = 440, end = null, type = 'sine', length = 0.15, gain = 0.12, delay = 0 }) {
  const ctx = ensureAudio();
  if (!ctx || muted) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (end) osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), start + length);
  amp.gain.setValueAtTime(0, start);
  amp.gain.linearRampToValueAtTime(gain, start + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(amp).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + length + 0.05);
}

function noiseBurst({ length = 0.12, gain = 0.1, delay = 0, low = 800, high = 3200 }) {
  const ctx = ensureAudio();
  if (!ctx || muted) return;
  const start = ctx.currentTime + delay;
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * length), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = (low + high) / 2;
  filter.Q.value = 0.7;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + length);
  source.connect(filter).connect(amp).connect(ctx.destination);
  source.start(start);
}

export const sfx = {
  select() { tone({ freq: 660, end: 880, type: 'triangle', length: 0.07, gain: 0.08 }); },
  move() { tone({ freq: 220, end: 180, type: 'sine', length: 0.06, gain: 0.05 }); },
  sword() { noiseBurst({ length: 0.14, gain: 0.12, low: 1200, high: 5200 }); tone({ freq: 180, end: 70, type: 'square', length: 0.12, gain: 0.06 }); },
  bow() { noiseBurst({ length: 0.1, gain: 0.08, low: 2000, high: 6000 }); tone({ freq: 920, end: 420, type: 'sawtooth', length: 0.12, gain: 0.04 }); },
  fire() { noiseBurst({ length: 0.28, gain: 0.13, low: 300, high: 1800 }); tone({ freq: 140, end: 60, type: 'sawtooth', length: 0.24, gain: 0.07 }); },
  miss() { noiseBurst({ length: 0.16, gain: 0.07, low: 1600, high: 4800 }); },
  heal() { [523, 659, 784].forEach((f, i) => tone({ freq: f, type: 'sine', length: 0.22, gain: 0.07, delay: i * 0.07 })); },
  death() { tone({ freq: 320, end: 55, type: 'triangle', length: 0.4, gain: 0.11 }); noiseBurst({ length: 0.3, gain: 0.06, low: 200, high: 900 }); },
  slam() { tone({ freq: 90, end: 38, type: 'sine', length: 0.5, gain: 0.2 }); noiseBurst({ length: 0.4, gain: 0.14, low: 120, high: 700 }); },
  turn() { tone({ freq: 440, end: 587, type: 'triangle', length: 0.12, gain: 0.07 }); },
  victory() { [392, 523, 659, 784, 1046].forEach((f, i) => tone({ freq: f, type: 'triangle', length: 0.3, gain: 0.09, delay: i * 0.11 })); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone({ freq: f, type: 'triangle', length: 0.34, gain: 0.09, delay: i * 0.14 })); },
  denied() { tone({ freq: 160, end: 120, type: 'square', length: 0.12, gain: 0.06 }); },
};

export function startAmbient() {
  const ctx = ensureAudio();
  if (!ctx || muted || ambientNodes) return;
  const gain = ctx.createGain();
  gain.gain.value = 0.018;
  gain.connect(ctx.destination);
  const oscA = ctx.createOscillator();
  const oscB = ctx.createOscillator();
  oscA.type = 'sine';
  oscB.type = 'triangle';
  oscA.frequency.value = 110;
  oscB.frequency.value = 164.8;
  oscA.connect(gain);
  oscB.connect(gain);
  oscA.start();
  oscB.start();
  ambientNodes = { gain, oscA, oscB };
}

export function stopAmbient() {
  if (!ambientNodes) return;
  try {
    ambientNodes.oscA.stop();
    ambientNodes.oscB.stop();
    ambientNodes.gain.disconnect();
  } catch (err) {
    // Already stopped; nothing to clean up.
  }
  ambientNodes = null;
}
