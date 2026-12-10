let context;
let click;

export function mechanicalClick() {
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') void context.resume().catch(() => {});
    if (!click) {
      click = context.createBuffer(1, Math.round(context.sampleRate * 0.17), context.sampleRate);
      const samples = click.getChannelData(0);
      let prior = 0;
      for (let i = 0; i < samples.length; i++) {
        const t = i / context.sampleRate;
        const noise = Math.random() * 2 - 1;
        const release = Math.max(0, t - 0.095);
        samples[i] = (noise - prior * 0.65) * (0.27 * Math.exp(-t * 220) +
          (release ? 0.16 * Math.exp(-release * 230) : 0)) +
          Math.sin(t * 2 * Math.PI * 115) * 0.29 * Math.exp(-t * 85) +
          (release ? Math.sin(release * 2 * Math.PI * 245) * 0.15 * Math.exp(-release * 100) : 0);
        prior = noise;
      }
    }
    const source = context.createBufferSource();
    source.buffer = click;
    effectOutput(source);
    source.start();
  } catch {
    // Button input remains available on platforms without Web Audio.
  }
}

export function packageSound(kind) {
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') void context.resume().catch(() => {});
    const opening = kind === 'open';
    const duration = opening ? .24 : .18;
    const buffer = context.createBuffer(1, Math.round(context.sampleRate * duration), context.sampleRate);
    const samples = buffer.getChannelData(0);
    let paper = 0;
    for (let i = 0; i < samples.length; i++) {
      const t = i / context.sampleRate;
      const noise = Math.random() * 2 - 1;
      paper = paper * .76 + noise * .24;
      const envelope = opening ? Math.sin(Math.PI * t / duration) ** 2 : Math.exp(-t * 52);
      const pitch = opening ? 175 : 84;
      const texture = opening ? (noise - paper) * (.5 + .5 * Math.sin(t * 640) ** 2) : paper;
      samples[i] = envelope * (texture * .42 + Math.sin(Math.PI * 2 * pitch * t) * (opening ? .035 : .38));
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    effectOutput(source);
    source.start(context.currentTime + (opening ? 0 : .11));
  } catch {
    // Audio availability does not affect the order or parcel state.
  }
}

export function scratchSound() {
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') void context.resume().catch(() => {});
    const rate = context.sampleRate;
    const buffer = context.createBuffer(1, Math.round(rate * .07), rate);
    const samples = buffer.getChannelData(0);
    let previous = 0;
    for (let i = 0; i < samples.length; i++) {
      const noise = Math.random() * 2 - 1;
      const envelope = Math.sin(Math.PI * i / samples.length) ** 2;
      samples[i] = (noise - previous * .68) * envelope * (.075 + .02 * Math.sin(i / 19));
      previous = noise;
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    effectOutput(source);
    source.start();
  } catch {
    // The scratch mask remains usable without sound.
  }
}

const audioKey = 'the-button:audio';
const preferences = { ambience: 32, effects: 100 };
try {
  const saved = JSON.parse(localStorage.getItem(audioKey));
  for (const key of Object.keys(preferences)) {
    if (Number.isInteger(saved?.[key]) && saved[key] >= 0 && saved[key] <= 100) preferences[key] = saved[key];
  }
} catch {
  // Audio preferences are optional when browser storage is unavailable.
}

let hum;
let audioGesture = false;
let titleAudible = false;

function effectOutput(source) {
  const level = context.createGain();
  level.gain.value = preferences.effects / 100;
  source.connect(level);
  level.connect(context.destination);
}

export function titleAmbience(audible, gesture = false) {
  titleAudible = audible;
  audioGesture ||= gesture;
  if (!audioGesture) return;
  try {
    if (!hum && audible && preferences.ambience) {
      context ??= new AudioContext();
      if (context.state === 'suspended') void context.resume().catch(() => {});
      hum = context.createGain();
      hum.gain.value = 0;
      hum.connect(context.destination);
      for (const [frequency,type, volume] of [[48,'sine',.55],[51,'sine',.36],[97,'triangle',.09],[193,'sine',.033]]) {
        const oscillator = context.createOscillator();
        const voice = context.createGain();
        oscillator.frequency.value = frequency;
        oscillator.type = type;
        voice.gain.value = volume;
        oscillator.connect(voice);
        voice.connect(hum);
        oscillator.start();
      }
    }
    if (hum) hum.gain.setTargetAtTime(audible && !document.hidden ? preferences.ambience / 100 * .045 : 0, context.currentTime, .28);
  } catch {
    // The title remains usable without audio.
  }
}

export function bindAudioSettings(dialog) {
  for (const input of dialog.querySelectorAll('[data-audio]')) {
    const channel = input.dataset.audio;
    input.value = preferences[channel];
    input.addEventListener('input', () => {
      preferences[channel] = Number(input.value);
      try { localStorage.setItem(audioKey, JSON.stringify(preferences)); } catch { /* Optional preference. */ }
      titleAmbience(titleAudible, true);
    });
  }
}

document.addEventListener('visibilitychange', () => titleAmbience(titleAudible));
