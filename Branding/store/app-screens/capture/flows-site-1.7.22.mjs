// The phones in "How it looks" on mp-tree.net, as MPTree 1.7.22 looks, light, like
// 1.7.0 was. Needs the xmas-simple code in Play mode on :5176 (launch config
// "mptree-play-shots-142").
//   node shots.mjs <project root> flows-site-1.7.22.mjs ../shots-site-1.7.22
import { SLEEVES } from "../../../tiktok/covers.mjs";

const PORT = 5176;

// Discover shows Audius' real trending songs, with real artists and their
// covers. The website must not advertise someone else's music, so before the
// shot every row gets an invented song, artist and sleeve (the same invented
// sleeves the films use), and the licence badge reads CC BY.
const INVENTED = [["Night Bus Home", "Tape Garden"], ["Glass Harbour", "Lumen Fold"], ["Slow Orbit", "Mira Kade"],
  ["Paper Lanterns", "Coastline Kids"], ["Velvet Static", "Oslo Rain"], ["Sunday Loop", "Hollow Pines"],
  ["Afterglow Drive", "Neon Fern"], ["Quiet Machines", "Atlas Low"]];
const INVENT = `(() => {
  const S = ${JSON.stringify(Object.values(SLEEVES))}, N = ${JSON.stringify(INVENTED)};
  let n = 0;
  for (const b of document.querySelectorAll('[aria-label="Download"]')) {
    let row = b;
    while (row.parentElement && row.parentElement.querySelectorAll('[aria-label="Download"]').length === 1) row = row.parentElement;
    const img = row.querySelector("img");
    if (img) { img.srcset = ""; img.src = "data:image/svg+xml," + encodeURIComponent(S[n % S.length]); }
    const leaves = [...row.querySelectorAll("*")].filter(e => !e.children.length && e.textContent.trim() && !/^[0-9]+$/.test(e.textContent.trim()));
    if (leaves[0]) leaves[0].textContent = N[n % N.length][0];
    if (leaves[1]) leaves[1].textContent = N[n % N.length][1];
    if (leaves[2]) leaves[2].textContent = "CC BY";
    n++;
  }
  return n;
})()`;
const SEEN = { mptree_music_hint: "done", mptree_getmusic_seen: "1" };
const next = name => [{ tap: { label: "More options for " + name } }, { tap: { text: "Play next" }, wait: 1500 }];

export const FLOWS = {
  songs: { port: PORT, theme: "light", storage: SEEN, steps: [{ wait: 1500 }, { shot: "songs" }] },
  player: {
    port: PORT, theme: "light", storage: SEEN,
    steps: [{ tap: { text: "Static Bloom" } }, { wait: 1200 }, { dump: "after-play" },
      { tap: { label: "Expand player" } }, { wait: 6000 }, { shot: "player" }],
  },
  discover: {
    port: PORT, theme: "light", storage: SEEN,
    steps: [{ wait: 1200 }, { tap: { label: "Discover" } }, { wait: 9000 }, { js: INVENT, print: true, wait: 1200 }, { shot: "discover" }],
  },
  playlists: {
    port: PORT, theme: "light", storage: SEEN,
    steps: [{ tap: { tour: "playlists" } }, { wait: 1200 }, { shot: "playlists" }],
  },
};
