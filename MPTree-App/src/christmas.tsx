// ─── CHRISTMAS ───────────────────────────────────────────────────────────────
// From 1 December up to and including 26 December (Caelan, 3 Dec): a
// Christmas hat on the mark, at the start and on the header card, and a
// Christmas wall on the way to Discover (DiscoverView's Wall). Black and white
// like the rest of the app: the hat is drawn in the mark's own colour, with
// the rim and the pompom in the ground's.

/** Whether today is in the Christmas days. */
export function isChristmas(now = new Date()): boolean {
  return now.getMonth() === 11 && now.getDate() <= 26;
}

/**
 * The hat, laid over a Logo of the same box: the parent is position:relative
 * and as large as the mark. It sits on the mark's left peak, tipped over.
 * `drop` lets it fall on with a little bounce, for the start.
 */
export function ChristmasHat({ color, ground, drop = false }: { color: string; ground: string; drop?: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 120 100" style={{
      position: "absolute", left: "-15%", top: "-25%", width: "52%", overflow: "visible", pointerEvents: "none",
      transform: "rotate(-16deg)", transformOrigin: "50% 80%",
      animation: drop ? "mpHatDrop 0.7s cubic-bezier(0.3, 1.4, 0.5, 1) both" : undefined,
    }}>
      {drop && <style>{"@keyframes mpHatDrop { from { opacity: 0; transform: translateY(-60%) rotate(-30deg); } 40% { opacity: 1; } to { opacity: 1; transform: rotate(-16deg); } } @media (prefers-reduced-motion: reduce) { svg { animation: none !important; } }"}</style>}
      <path d="M16 74C22 36 56 8 96 16C108 19 112 32 106 44C98 40 91 46 88 74Z" fill={color} />
      <circle cx="105" cy="50" r="11" fill={ground} stroke={color} strokeWidth="6" />
      <rect x="6" y="68" width="92" height="22" rx="11" fill={ground} stroke={color} strokeWidth="6" />
    </svg>
  );
}

/** Christmas sleeves for the wall on the way to Discover, in the same black
 *  and white as the usual ones: presents with a ribbon, snowflakes, stars,
 *  trees, baubles, a knitted pattern and candy stripes. */
const svg = (body: string, bg: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><rect width='100' height='100' fill='${bg}'/>${body}</svg>`)}") center/cover`;
const SNOW = "<g stroke='#fff' stroke-width='5' stroke-linecap='round'><path d='M50 18v64M22 34l56 32M22 66l56-32'/><path d='M42 22l8 8 8-8M42 78l8-8 8 8'/></g>";
const STAR = (c: string) => `<path d='M50 16l9.5 21 23 2.5-17.2 15.5 4.9 22.6L50 66 29.8 77.6l4.9-22.6L17.5 39.5l23-2.5z' fill='${c}'/>`;
const TREE = (c: string) => `<path d='M50 14 74 48H62l18 26H20l18-26H26z' fill='${c}'/><rect x='45' y='74' width='10' height='12' fill='${c}'/>`;
const BAUBLE = (c: string, line: string) => `<path d='M50 12v14' stroke='${c}' stroke-width='4'/><rect x='43' y='24' width='14' height='8' fill='${c}'/><circle cx='50' cy='58' r='26' fill='${c}'/><path d='M26 56q24 10 48 0' stroke='${line}' stroke-width='5' fill='none'/>`;
const GIFT = (c: string, ribbon: string) => `<rect x='18' y='34' width='64' height='50' fill='${c}'/><rect x='14' y='26' width='72' height='14' fill='${c}'/><path d='M50 26v58M14 33h72' stroke='${ribbon}' stroke-width='7'/><path d='M50 26c-8-14-24-12-18-2 4 5 12 3 18 2zm0 0c8-14 24-12 18-2-4 5-12 3-18 2z' fill='${ribbon}'/>`;

export const CHRISTMAS_SLEEVES = [
  svg(GIFT("#161616", "#f4f4f4"), "#e9e9e9"),
  svg(SNOW, "#111"),
  svg(STAR("#111"), "#f4f4f4"),
  "repeating-linear-gradient(45deg,#f2f2f2 0 7px,#141414 7px 14px)",
  svg(TREE("#f4f4f4"), "#1a1a1a"),
  svg(BAUBLE("#161616", "#f4f4f4"), "#d9d9d9"),
  "radial-gradient(#fff 1.4px,transparent 1.8px) 0 0/9px 9px,#202020",
  svg(GIFT("#f4f4f4", "#161616"), "#2b2b2b"),
  svg(STAR("#f4f4f4"), "#0a0a0a"),
  "repeating-linear-gradient(135deg,#111 0 4px,#fff 4px 8px,#111 8px 12px,#bdbdbd 12px 20px)",
  svg(TREE("#161616"), "#e9e9e9"),
  svg(BAUBLE("#f4f4f4", "#161616"), "#111"),
  svg(SNOW, "#3a3a3a"),
];
