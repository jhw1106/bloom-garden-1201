// Bloom Garden — synthesized sound effects.
// All sounds are built from WebAudio oscillators and filtered noise, so the
// game ships no audio files. The context is created on the first user gesture.

let audioContext = null;
let muted = false;

export function setMuted(value) {
  muted = value;
  return muted;
}

export function isMuted() {
  return muted;
}

function context() {
  if (audioContext === null) {
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (!AC) return null;
    audioContext = new AC();
  }
  if (audioContext.state === 'suspended') void audioContext.resume();
  return audioContext;
}

function tone(freq, startAt, length, type, volume) {
  if (muted) return;
  const ctx = context();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  const t = ctx.currentTime + startAt;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + length + 0.05);
}

function splashNoise(startAt, length, volume) {
  if (muted) return;
  const ctx = context();
  if (!ctx) return;
  const size = Math.floor(ctx.sampleRate * length);
  const buffer = ctx.createBuffer(1, size, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < size; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / size);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 1200;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(ctx.currentTime + startAt);
}

// A soft plip when a seed goes into the soil.
export function playPlant() {
  tone(520, 0, 0.12, 'sine', 0.16);
  tone(780, 0.07, 0.14, 'sine', 0.12);
}

// Water: a short filtered-noise splash with a low droplet blip.
export function playWater() {
  splashNoise(0, 0.28, 0.22);
  tone(300, 0.05, 0.1, 'sine', 0.1);
  tone(240, 0.16, 0.1, 'sine', 0.08);
}

// Harvest: a bright two-note chime.
export function playHarvest() {
  tone(880, 0, 0.16, 'triangle', 0.18);
  tone(1318, 0.09, 0.22, 'triangle', 0.14);
}

// Coins: a quick rising arpeggio.
export function playCoins() {
  [660, 880, 1108, 1318].forEach((f, i) => tone(f, i * 0.06, 0.14, 'triangle', 0.14));
}

// A short thud for clearing weeds and withered plants.
export function playClear() {
  tone(180, 0, 0.12, 'sine', 0.16);
  splashNoise(0, 0.08, 0.08);
}

// The day-end jingle: a gentle four-note turn.
export function playDayEnd() {
  [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.11, 0.2, 'sine', 0.12));
}

// Win fanfare / lose sigh.
export function playWin() {
  [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, i * 0.12, 0.3, 'triangle', 0.16));
}
export function playLose() {
  [392, 330, 262].forEach((f, i) => tone(f, i * 0.16, 0.3, 'sine', 0.12));
}

// Play the sound that matches a state event, if any.
export function playEvent(event) {
  if (!event) return;
  if (event.kind === 'plant') playPlant();
  else if (event.kind === 'water') playWater();
  else if (event.kind === 'harvest') playHarvest();
  else if (event.kind === 'sell') playCoins();
  else if (event.kind === 'clear') playClear();
  else if (event.kind === 'day') playDayEnd();
  else if (event.kind === 'won') playWin();
  else if (event.kind === 'lost') playLose();
}
