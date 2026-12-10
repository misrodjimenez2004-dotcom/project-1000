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
    source.connect(context.destination);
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
    source.connect(context.destination);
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
    source.connect(context.destination);
    source.start();
  } catch {
    // The scratch mask remains usable without sound.
  }
}
