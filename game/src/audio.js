// Synthesized sound: no audio files, no network. A small WebAudio kit —
// engine hum pitched by speed, drift hiss, item chimes, countdown beeps
// and a finish fanfare. Created lazily on the first user gesture.

let ctx = null;
let master = null;
let engineOsc = null;
let engineGain = null;
let engineFilter = null;
let muted = false;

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
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  engineFilter = ctx.createBiquadFilter();
  engineFilter.type = 'lowpass';
  engineFilter.frequency.value = 900;
  engineOsc.connect(engineFilter).connect(engineGain).connect(master);
  engineOsc.start();
  return true;
}

function tone(freq, dur, type = 'sine', vol = 0.22, slideTo = null, delay = 0) {
  if (!ensure()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, vol = 0.16, freq = 1400, delay = 0) {
  if (!ensure()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
}

export const sfx = {
  unlock() { ensure(); },
  setMuted(value) {
    muted = value;
    if (master) master.gain.value = muted ? 0 : 0.5;
  },
  engine(speedPct, racing) {
    if (!ctx || !engineOsc) return;
    const target = racing ? 55 + speedPct * 165 : 0;
    engineOsc.frequency.setTargetAtTime(Math.max(40, target), ctx.currentTime, 0.08);
    if (engineFilter) {
      engineFilter.frequency.setTargetAtTime(500 + speedPct * 1500, ctx.currentTime, 0.1);
    }
    engineGain.gain.setTargetAtTime(racing ? 0.028 + speedPct * 0.03 : 0, ctx.currentTime, 0.1);
  },
  count() { tone(440, 0.16, 'square', 0.16); },
  go() { tone(880, 0.42, 'square', 0.2); tone(1320, 0.42, 'sine', 0.14); },
  pickup() { tone(720, 0.1, 'sine', 0.18); tone(1080, 0.14, 'sine', 0.18, null, 0.07); },
  itemReady() { tone(1180, 0.12, 'triangle', 0.2); tone(1560, 0.16, 'triangle', 0.18, null, 0.08); },
  pad() { noise(0.32, 0.12, 900); tone(520, 0.3, 'sine', 0.12, 1040); },
  boost(tier = 1) {
    noise(0.55, 0.2, 700);
    tone(tier === 2 ? 300 : 380, 0.5, 'sawtooth', 0.1, tier === 2 ? 980 : 760);
  },
  driftStart() { noise(0.22, 0.1, 2400); },
  driftTick() { noise(0.07, 0.045, 3000); },
  orb() { tone(900, 0.34, 'sine', 0.16, 320); },
  slick() { tone(300, 0.2, 'sine', 0.14, 140); },
  shield() { tone(660, 0.3, 'sine', 0.16, 990); },
  shieldBlock() { tone(990, 0.18, 'triangle', 0.2, 660); },
  comet() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.18, null, i * 0.07)); },
  bell() { tone(1568, 0.7, 'sine', 0.2); tone(2093, 0.6, 'sine', 0.12, null, 0.05); noise(0.4, 0.08, 500); },
  hit() { noise(0.3, 0.22, 420); tone(180, 0.32, 'square', 0.16, 70); },
  bump() { noise(0.14, 0.14, 600); },
  lap() { tone(784, 0.16, 'triangle', 0.18); tone(1046, 0.2, 'triangle', 0.18, null, 0.1); },
  finalLap() { [784, 988, 1175].forEach((f, i) => tone(f, 0.2, 'triangle', 0.2, null, i * 0.1)); },
  click() { tone(700, 0.06, 'triangle', 0.12); },
  fanfare(won) {
    const notes = won ? [523, 659, 784, 1046, 784, 1046] : [392, 523, 659, 784];
    notes.forEach((f, i) => tone(f, 0.34, 'triangle', 0.2, null, i * 0.14));
  },
};
