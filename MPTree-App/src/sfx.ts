import paperUrl from "./assets/present-paper.mp3";
import chimesUrl from "./assets/present-chimes.mp3";

// ─── THE PRESENT'S SOUNDS ────────────────────────────────────────────────────
// Two sounds, both for the Christmas present (Caelan, 3 Dec), from the files
// he picked on Pixabay (free to use in an app, no credit needed):
//   - wrapping paper rustling as it opens ("wrapping paper rustle",
//     freesound_community), 1.8 s of it;
//   - Christmas chimes once it is open ("christmas chimes transitions",
//     djartmusic), the first 6 s, fading out.
// Cut and levelled with ffmpeg into src/assets/present-*.mp3.
//
// Through Web Audio rather than an <audio> element: an element asks Android
// for the sound to itself and the music someone is listening to would stop;
// Web Audio plays alongside (see lanternVoice.ts). Fetched and decoded when
// the present comes up, so they play the moment they are needed.

// The context lives only while a sound plays. One left open keeps an audio
// stream and its real-time thread running for good: opening it made the
// music stutter, and after the present the whole app was slower (Caelan,
// 11 Dec). Decoding needs no output, so it goes through an offline context.
let ctx: AudioContext | null = null;
let playing = 0;
const clips = new Map<string, Promise<AudioBuffer | null>>();

function load(url: string): Promise<AudioBuffer | null> {
  let p = clips.get(url);
  if (!p) {
    p = fetch(url).then(r => r.arrayBuffer())
      .then(b => new OfflineAudioContext(2, 1, 44100).decodeAudioData(b))
      .catch(() => null);
    clips.set(url, p);
  }
  return p;
}

function play(url: string, vol: number) {
  void load(url).then(buf => {
    if (!buf) return;
    try { ctx ??= new AudioContext({ latencyHint: "playback" }); } catch { return; }
    const c = ctx;
    const go = () => {
      const s = c.createBufferSource();
      s.buffer = buf;
      const g = c.createGain();
      g.gain.value = vol;
      s.connect(g).connect(c.destination);
      playing++;
      s.onended = () => {
        if (--playing > 0 || ctx !== c) return;
        ctx = null;
        void c.close().catch(() => {});
      };
      s.start();
    };
    if (c.state === "running") go();
    else void c.resume().then(() => { if (c.state === "running") go(); }).catch(() => {});
  });
}

/** The present came up: both sounds are fetched now. */
export function preparePresentSounds(): void {
  void load(paperUrl);
  void load(chimesUrl);
}
/** The wrapping paper, as the present opens. */
export function presentPaperSound(): void { play(paperUrl, 0.9); }
/** The chimes, once it is open. */
export function presentChimesSound(): void { play(chimesUrl, 0.7); }
