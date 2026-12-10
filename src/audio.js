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
