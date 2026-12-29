import type { ReactNode } from "react";

// The signs of the turntable: drawn for it, a little heavier in their fill and
// lighter in their line than the phone's (components/Icons.tsx).

const Sign = ({ size = 20, sw = 1.7, children }: { size?: number; sw?: number; children: ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ display: "block", flexShrink: 0 }}>{children}</svg>
);
type P = { size?: number };
export const D = {
  Play: ({ size = 20 }: P) => <Sign size={size}><path d="M7 4.2v15.6a.6.6 0 0 0 .92.5l12-7.8a.6.6 0 0 0 0-1L7.92 3.7a.6.6 0 0 0-.92.5Z" fill="currentColor" stroke="none" /></Sign>,
  Pause: ({ size = 20 }: P) => <Sign size={size}><rect x="6" y="4" width="4" height="16" rx=".6" fill="currentColor" stroke="none" /><rect x="14" y="4" width="4" height="16" rx=".6" fill="currentColor" stroke="none" /></Sign>,
  Next: ({ size = 20 }: P) => <Sign size={size} sw={1.8}><path d="M5 5.2v13.6l10-6.8Z" fill="currentColor" stroke="none" /><line x1="18.5" y1="5" x2="18.5" y2="19" /></Sign>,
  Prev: ({ size = 20 }: P) => <Sign size={size} sw={1.8}><path d="M19 5.2v13.6L9 12Z" fill="currentColor" stroke="none" /><line x1="5.5" y1="5" x2="5.5" y2="19" /></Sign>,
  Shuffle: ({ size = 20 }: P) => <Sign size={size}><path d="M3 7h3.4c2.2 0 3.4 1.2 4.6 3l2 4c1.2 1.8 2.4 3 4.6 3H21" /><path d="M3 17h3.4c1.5 0 2.6-.6 3.5-1.6M14 8.6C14.9 7.6 16 7 17.5 7H21" /><path d="M18.5 4.5 21 7l-2.5 2.5M18.5 14.5 21 17l-2.5 2.5" /></Sign>,
  Repeat: ({ size = 20, one = false }: P & { one?: boolean }) => <Sign size={size}><path d="M4 11V9.5A3.5 3.5 0 0 1 7.5 6H20M20 13v1.5a3.5 3.5 0 0 1-3.5 3.5H4" /><path d="M17.5 3.5 20 6l-2.5 2.5M6.5 15.5 4 18l2.5 2.5" />{one && <path d="M11 10.6l1.5-1v5" strokeWidth="1.6" />}</Sign>,
  Search: ({ size = 20 }: P) => <Sign size={size}><circle cx="10.5" cy="10.5" r="6.5" /><line x1="15.5" y1="15.5" x2="20.5" y2="20.5" /></Sign>,
  Volume: ({ size = 20, off = false, low = false }: P & { off?: boolean; low?: boolean }) => <Sign size={size}><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z" fill="currentColor" />{off ? <><line x1="16" y1="9.5" x2="21" y2="14.5" /><line x1="21" y1="9.5" x2="16" y2="14.5" /></> : <><path d="M15.5 9a4.2 4.2 0 0 1 0 6" />{!low && <path d="M18 6.5a8 8 0 0 1 0 11" />}</>}</Sign>,
  Heart: ({ size = 20, on = false }: P & { on?: boolean }) => <Sign size={size}><path d="M12 20S4 15.2 4 9.4A4.4 4.4 0 0 1 12 6.8a4.4 4.4 0 0 1 8 2.6C20 15.2 12 20 12 20Z" fill={on ? "currentColor" : "none"} /></Sign>,
  More: ({ size = 20 }: P) => <Sign size={size}>{[5, 12, 19].map(x => <circle key={x} cx={x} cy="12" r="1.5" fill="currentColor" stroke="none" />)}</Sign>,
  Plus: ({ size = 20 }: P) => <Sign size={size}><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></Sign>,
  Close: ({ size = 20 }: P) => <Sign size={size} sw={1.6}><line x1="6" y1="6" x2="18" y2="18" /><line x1="18" y1="6" x2="6" y2="18" /></Sign>,
  Down: ({ size = 20 }: P) => <Sign size={size} sw={1.8}><polyline points="6 9.5 12 15.5 18 9.5" /></Sign>,
  Up: ({ size = 20 }: P) => <Sign size={size} sw={1.8}><polyline points="6 14.5 12 8.5 18 14.5" /></Sign>,
  Check: ({ size = 20 }: P) => <Sign size={size} sw={2}><polyline points="5 12.5 10 17.5 19.5 7" /></Sign>,
  Small: ({ size = 20 }: P) => <Sign size={size} sw={1.6}><rect x="3.5" y="5" width="17" height="14" /><rect x="12" y="12" width="6" height="4.5" fill="currentColor" stroke="none" /></Sign>,
  Bin: ({ size = 20 }: P) => <Sign size={size}><path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10.2 10.5v5.5M13.8 10.5v5.5" /></Sign>,
  Gear: ({ size = 20 }: P) => <Sign size={size} sw={1.6}><circle cx="12" cy="12" r="3" /><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8" /></Sign>,
  Person: ({ size = 20 }: P) => <Sign size={size}><circle cx="12" cy="8" r="3.8" /><path d="M4.5 20c.4-4 3.6-6.5 7.5-6.5s7.1 2.5 7.5 6.5" /></Sign>,
  Grip: ({ size = 20 }: P) => <Sign size={size}>{[8, 12, 16].flatMap(y => [9.5, 14.5].map(x => <circle key={`${x}${y}`} cx={x} cy={y} r="1.1" fill="currentColor" stroke="none" />))}</Sign>,
  Edit: ({ size = 20 }: P) => <Sign size={size}><path d="M5 19l.9-3.7L16.2 5a1.5 1.5 0 0 1 2.1 0l.700.7a1.5 1.5 0 0 1 0 2.1L8.7 18.1 5 19Z" /></Sign>,
  Share: ({ size = 20 }: P) => <Sign size={size}><path d="M12 14.5V4M8 7.5 12 3.5l4 4M5 13v6.5h14V13" /></Sign>,
  Words: ({ size = 20 }: P) => <Sign size={size}><path d="M4.5 6h15M4.5 10.5h9.5M4.5 15h13M4.5 19.5h7" /></Sign>,
  Cut: ({ size = 20 }: P) => <Sign size={size}><circle cx="6.5" cy="6.5" r="2.6" /><circle cx="6.5" cy="17.5" r="2.6" /><path d="M8.7 8 20 18.5M8.7 16 20 5.500" /></Sign>,
  After: ({ size = 20 }: P) => <Sign size={size}><path d="M4 6.5h11M4 11.500h7M4 16.500h7" /><path d="M14.500 11.500v8l6-4Z" fill="currentColor" stroke="none" /></Sign>,
  List: ({ size = 20 }: P) => <Sign size={size}><path d="M5 6.500h14M5 12h14M5 17.500h14" /></Sign>,
  Out: ({ size = 20 }: P) => <Sign size={size}><rect x="4" y="5" width="16" height="14" /><line x1="8.500" y1="12" x2="15.500" y2="12" /></Sign>,
  Get: ({ size = 20 }: P) => <Sign size={size} sw={1.8}><path d="M12 4v11.500M6.500 10.500l5.500 5.500 5.500-5.500M5 20h14" /></Sign>,
  Wait: ({ size = 20 }: P) => <span className="swait" style={{ display: "flex" }}><Sign size={size} sw={1.8}><path d="M12 3.500a8.500 8.500 0 1 1-8.500 8.500" /></Sign></span>,
  Back: ({ size = 20 }: P) => <Sign size={size} sw={1.8}><polyline points="14.5 6 8.5 12 14.5 18" /></Sign>,
  Image: ({ size = 20 }: P) => <Sign size={size}><rect x="4" y="5" width="16" height="14" /><circle cx="9" cy="10" r="1.5" /><path d="M4.5 17.5 10 13l3 2.5 3-3 4 4" /></Sign>,
};
