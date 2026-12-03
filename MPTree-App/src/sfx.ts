// ─── THE PRESENT'S SOUND ─────────────────────────────────────────────────────
// One sound only (Caelan, 3 Dec): the Christmas present tearing open. Wrapping
// paper rips in a few quick strokes, a crinkle settles, and the lid comes off
// the box with a soft knock. Made here from noise, so there is no file to
// load. Through Web Audio, which plays alongside the music instead of asking
// Android for the sound to itself (see lanternVoice.ts).

let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;

function noiseBuffer(c: AudioContext): AudioBuffer {
  if (noise && noise.sampleRate === c.sampleRate) return noise;
  const b = c.createBuffer(1, Math.round(c.sampleRate * 1.5), c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  noise = b;
  return b;
}

/** A stretch of noise through a band of frequencies, with its own loudness
 *  curve: [seconds from start, level] pairs. */
function band(c: AudioContext, at: number, lo: number, hi: number, curve: [number, number][]) {
  const s = c.createBufferSource();
  s.buffer = noiseBuffer(c);
  const hp = c.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = lo;
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = hi;
  const g = c.createGain();
  g.gain.setValueAtTime(0, at);
  for (const [t, v] of curve) g.gain.linearRampToValueAtTime(v, at + t);
  s.connect(hp).connect(lp).connect(g).connect(c.destination);
  const end = curve[curve.length - 1][0];
  s.start(at, Math.random() * 0.5);
  s.stop(at + end + 0.02);
}

/** One rip: paper fibres giving way, as many tiny cracks close together that
 *  are loudest in the middle of the stroke. */
function rip(c: AudioContext, at: number, ms: number, vol: number) {
  const d = ms / 1000;
  const curve: [number, number][] = [];
  const steps = Math.round(ms / 6);
  for (let i = 1; i <= steps; i++) {
    const x = i / steps;
    const shape = Math.sin(Math.PI * Math.min(1, x * 1.15)) ** 0.7;
    curve.push([x * d, vol * shape * (0.35 + Math.random() * 0.65)]);
  }
  curve.push([d + 0.01, 0]);
  band(c, at, 1800, 7500, curve);
  // The body of the tear, lower and smoother.
  band(c, at, 400, 2200, [[0.02, vol * 0.35], [d * 0.6, vol * 0.3], [d, 0]]);
}

/** The present tearing open, about a second long. */
export function presentOpenSound(): void {
  try {
    ctx ??= new AudioContext();
    const c = ctx;
    const play = () => {
      const t0 = c.currentTime + 0.02;
      rip(c, t0, 190, 0.32);
      rip(c, t0 + 0.2, 260, 0.42);
      rip(c, t0 + 0.5, 150, 0.28);
      // The crinkle of the loose paper settling.
      const crinkle: [number, number][] = [];
      for (let i = 1; i <= 40; i++) crinkle.push([i * 0.012, i % 3 === 0 ? 0.12 * (1 - i / 44) : 0.02]);
      band(c, t0 + 0.66, 2500, 9000, crinkle);
      // The lid off the box: a soft cardboard knock.
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(150, t0 + 0.9);
      o.frequency.exponentialRampToValueAtTime(80, t0 + 1.05);
      g.gain.setValueAtTime(0.0001, t0 + 0.9);
      g.gain.exponentialRampToValueAtTime(0.22, t0 + 0.905);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.08);
      o.connect(g).connect(c.destination);
      o.start(t0 + 0.9);
      o.stop(t0 + 1.12);
      band(c, t0 + 0.9, 150, 900, [[0.004, 0.18], [0.07, 0]]);
    };
    if (c.state === "running") play();
    else void c.resume().then(() => { if (c.state === "running") play(); }).catch(() => {});
  } catch { /* no sound here */ }
}
