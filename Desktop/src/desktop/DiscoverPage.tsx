import { Fragment, memo, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import type { T } from "../themes";
import type { VinylSkin } from "../look";
import { t } from "../i18n";
import { artistsOf, baseName, licenceChip, nextArt, POPULAR, POPULAR_ALL, SHELVES, type Artist, type FreeTrack, type Shelf } from "../discover";
import type { ListOf } from "../components/DiscoverView";
import { Key } from "./BigSong";
import { BigRecord } from "./BigRecord";
import { D } from "./DeckIcons";
import type { Guest } from "./guest";
import { still } from "./spin";

// ─── DISCOVER, BESIDE THE RECORD ─────────────────────────────────────────────
// Free music in the wide window. A click on a cover puts that song on the
// turntable: the record beside the page wears its cover, the arm follows it,
// and the bottom line says whose it is and has the download. So there is no
// card over the page, as there is on the phone. DiscoverView does the loading,
// the playing and the saving; this only draws it.

export type DiscoverApi = {
  play: (track: FreeTrack) => void; get: (track: FreeTrack, from: HTMLElement | null) => void;
  openList: (o: ListOf) => void; closeList: () => void; more: () => void; reload: () => void;
  site: (url: string) => void;
  /** Opens the box for the person's own site. */
  own: (now: string) => void;
};

type Got = number | "done" | undefined;
const GAP = 16;
const time = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const cutOff = { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } as const;

/** The download, its progress, and the tick once the song is in Songs. */
export function Get({ got, size, onGet, color, ground, off }: { got: Got; size: number; onGet: (from: HTMLElement) => void; color: string; ground?: string; off: string }) {
  const busy = typeof got === "number", done = got === "done", r = 8.6, c = 2 * Math.PI * r;
  const label = done ? t("In your Songs") : t("Download");
  return (
    <button type="button" className="skey" disabled={done || busy} aria-label={busy && got > 0 ? `${label} ${Math.round(got * 100)}%` : label} title={label}
      onClick={e => { e.stopPropagation(); onGet(e.currentTarget); }} style={{ width: size, height: size, color, background: ground, borderRadius: 0, opacity: done || busy ? 1 : undefined }}>
      {done ? <D.Check size={19} /> : busy ? (
        <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true" className={got < 0 ? "swait" : undefined}>
          <circle cx="11" cy="11" r={r} stroke={off} strokeWidth="2" />
          <circle cx="11" cy="11" r={r} stroke="currentColor" strokeWidth="2" strokeDasharray={c} strokeDashoffset={c * (1 - (got < 0 ? 0.25 : got))} transform="rotate(-90 11 11)" style={{ transition: "stroke-dashoffset .3s" }} />
        </svg>
      ) : <D.Get size={20} />}
    </button>
  );
}

/** A row that goes on past the edge, with two arrows to page through it. */
function Reel({ T, title, onAll, w, gap = GAP, children }: { T: T; title: string; onAll?: () => void; w: number; gap?: number; children: ReactNode }) {
  const row = useRef<HTMLDivElement | null>(null);
  const [end, setEnd] = useState({ first: true, last: false });
  const look = () => {
    const s = row.current;
    if (!s) return;
    const first = s.scrollLeft < 4, last = s.scrollLeft + s.clientWidth > s.scrollWidth - 4;
    setEnd(e => (e.first === first && e.last === last ? e : { first, last }));
  };
  useLayoutEffect(look, [w, children]);
  const page = (dir: 1 | -1) => row.current?.scrollBy({ left: dir * (row.current.clientWidth + gap), behavior: still() ? "auto" : "smooth" });
  const both = end.first && end.last;
  return (
    <section aria-label={title} style={{ contentVisibility: "auto", containIntrinsicSize: "auto 262px" }}>
      <Head T={T} title={title} onAll={onAll}>
        {!both && <>
          <Key label={t("Back")} size={36} color={T.text} disabled={end.first} onClick={() => page(-1)}><D.Back size={20} /></Key>
          <Key label={t("Next")} size={36} color={T.text} disabled={end.last} onClick={() => page(1)}><span style={{ display: "flex", transform: "scaleX(-1)" }}><D.Back size={20} /></span></Key>
        </>}
      </Head>
      <div ref={row} className="sreel" onScroll={look} style={{ display: "flex", gap }}>{children}</div>
    </section>
  );
}

function Head({ T, title, onAll, children }: { T: T; title: string; onAll?: () => void; children?: ReactNode }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 2, minHeight: 40, margin: "0 0 10px" }}>
      <h2 style={{ flex: 1, minWidth: 0, margin: 0, fontSize: 24, lineHeight: "32px", fontWeight: 500, letterSpacing: "-.015em", ...cutOff }}>{title}</h2>
      {onAll && <button type="button" className="slink" onClick={onAll} style={{ height: 40, padding: "0 10px", fontSize: 17, color: T.textSub }}>{t("See all")}</button>}
      {children}
    </div>
  );
}

const Arrow = () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" style={{ flexShrink: 0 }}><path d="M6.5 17.5 17 7M8.500 7H17v8.500" /></svg>;

export const DiscoverPage = memo(function DiscoverPage({ T, api, shelves, popAll, list, saved, dl, names, now, offline, failed, ownLink }: {
  T: T; api: RefObject<DiscoverApi>;
  shelves: Record<string, FreeTrack[] | "error">; popAll: boolean;
  list: null | ListOf & { tracks: FreeTrack[]; more: boolean; busy: boolean; error?: boolean };
  saved: Record<string, string>; dl: Record<string, Got>; names: Set<string> | null;
  /** What is on: its id, whether it plays, and whether there is sound yet. */
  now: string;
  offline: boolean; failed: boolean; ownLink: string | null;
}) {
  const page = useRef<HTMLDivElement | null>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = page.current;
    if (!el) return;
    const o = new ResizeObserver(() => setW(el.clientWidth));
    o.observe(el);
    setW(el.clientWidth);
    return () => o.disconnect();
  }, []);
  const cols = Math.max(3, Math.min(8, Math.floor((w + GAP) / (126 + GAP))));
  const tile = Math.floor((w - GAP * (cols - 1)) / cols);
  const heads = Math.max(4, Math.min(12, Math.floor((w + 20) / (88 + 20)))), head = Math.floor((w - 20 * (heads - 1)) / heads);
  const twoRows = w >= 600;

  const got = (id: string): Got => dl[id] === "done" || (!!saved[id] && (!names || names.has(baseName(saved[id])))) ? "done" : dl[id];
  const [onId, plays, waits] = now.split("|");
  const sign = (id: string, big: boolean) => {
    const on = id === onId;
    return (
      <span aria-hidden="true" className={on ? "ssign is-on" : "ssign"}>
        {on && plays === "true" ? waits === "true" ? <D.Wait size={big ? 30 : 22} /> : <span className={big ? "sbars is-big" : "sbars"}><i /><i /><i /></span> : <D.Play size={big ? 26 : 19} />}
      </span>
    );
  };
  const art = (track: FreeTrack, size: number) => (
    <span data-cover="" style={{ position: "relative", display: "block", width: size, height: size, flexShrink: 0, background: T.dim, overflow: "hidden" }}>
      {track.art && <img src={track.art} alt="" loading="lazy" decoding="async" draggable={false} onError={e => nextArt(track, e.currentTarget)} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
      {sign(track.id, size > 60)}
    </span>
  );
  const by = (track: FreeTrack) => [track.artist, licenceChip(track.license)].filter(Boolean).join(", ");
  const says = (track: FreeTrack) => `${track.id === onId && plays === "true" ? t("Pause") : t("Play")}: ${[track.title, track.artist].filter(Boolean).join(", ")}`;

  const row = (track: FreeTrack, rank?: number) => (
    <div key={track.id} data-fly="" className="stune" style={{ display: "flex", alignItems: "center", gap: 8, height: 62 }}>
      <button type="button" className="splain" aria-label={says(track)} onClick={() => api.current.play(track)} style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 14 }}>
        {rank !== undefined && <span style={{ width: 20, fontSize: 17, color: T.textSub, fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>{rank}</span>}
        {art(track, 46)}
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontSize: 18, lineHeight: "24px", fontWeight: 500, ...cutOff }}>{track.title}</span>
          <span style={{ display: "block", fontSize: 15.5, lineHeight: "20px", color: T.textSub, ...cutOff }}>{by(track)}</span>
        </span>
        {rank === undefined && <span style={{ fontSize: 16, color: T.textSub, fontVariantNumeric: "tabular-nums" }}>{time(track.duration)}</span>}
      </button>
      <Get got={got(track.id)} size={38} color={T.text} off={T.muted} onGet={el => api.current.get(track, el)} />
    </div>
  );
  const blank = (n: number) => (
    <div key={`b${n}`} aria-hidden="true" style={{ display: "flex", alignItems: "center", gap: 14, height: 62 }}>
      <span style={{ width: 20 }} /><span style={{ width: 46, height: 46, background: T.dim }} /><span style={{ width: "44%", height: 12, background: T.dim }} />
    </div>
  );

  const shelf = (s: Shelf) => {
    const tracks = shelves[s.key];
    if (tracks === "error" || tracks?.length === 0) return null;
    return (
      <Reel key={s.key} T={T} w={w} title={t(s.label)} onAll={tracks ? () => api.current.openList({ title: t(s.label), shelf: s }) : undefined}>
        {(tracks ?? Array.from({ length: cols }, () => null)).map((track, i) => track ? (
          <div key={track.id} data-fly="" className="stune" style={{ position: "relative", width: tile, flexShrink: 0 }}>
            <button type="button" className="splain" aria-label={says(track)} onClick={() => api.current.play(track)} style={{ display: "block", width: tile }}>
              {art(track, tile)}
              <span style={{ display: "block", marginTop: 8, fontSize: 17, lineHeight: "22px", fontWeight: 500, ...cutOff }}>{track.title}</span>
              <span style={{ display: "block", fontSize: 15, lineHeight: "20px", color: T.textSub, ...cutOff }}>{by(track)}</span>
            </button>
            <span style={{ position: "absolute", left: tile - 36, top: tile - 36 }}>
              <Get got={got(track.id)} size={36} color={T.text} ground={T.bg} off={T.muted} onGet={el => api.current.get(track, el)} />
            </span>
          </div>
        ) : (
          <div key={i} aria-hidden="true" style={{ width: tile, flexShrink: 0, paddingBottom: 50 }}><div style={{ height: tile, background: T.dim }} /></div>
        ))}
      </Reel>
    );
  };

  const face = (a: Artist, size: number) => (
    <span style={{ display: "block", width: size, height: size, borderRadius: "50%", overflow: "hidden", background: T.dim, flexShrink: 0 }}>
      {a.pic && <img src={a.pic} alt="" loading="lazy" draggable={false} onError={e => {
        const img = e.currentTarget, i = Number(img.dataset.try ?? -1) + 1;
        if (i < a.mirrors.length) { img.dataset.try = String(i); img.src = a.mirrors[i]; } else img.style.visibility = "hidden";
      }} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
    </span>
  );

  const popular = shelves[POPULAR.key], popTitle = popAll ? t("Popular songs") : t("Popular this week");
  const artists = artistsOf(Object.values(shelves).flatMap(v => (Array.isArray(v) ? v : [])));
  const link = { padding: "7px 0", fontSize: 17, lineHeight: "24px", color: T.text, display: "inline-flex", alignItems: "center", gap: 7, whiteSpace: "normal", textAlign: "left" } as const;
  const site = (label: string, url: string) => <button key={url} type="button" className="slink sout-link" onClick={() => api.current.site(url)} style={link}>{label}<Arrow /></button>;
  const ownName = ownLink?.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

  const home = () => <>
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0 30px", marginBottom: 14 }}>
      {site(t("More music on Internet Archive"), "https://archive.org/details/audio")}
      {site(t("Buy music on Bandcamp"), "https://bandcamp.com")}
      {ownLink ? (
        <span style={{ display: "inline-flex", alignItems: "center", gap: 4, minWidth: 0 }}>
          <button type="button" className="slink sout-link" onClick={() => api.current.site(ownLink)} style={{ ...link, minWidth: 0 }}><span style={{ maxWidth: 220, ...cutOff }}>{ownName}</span><Arrow /></button>
          <Key label={t("Change the link")} size={34} color={T.textSub} onClick={() => api.current.own(ownLink)}><D.Edit size={17} /></Key>
        </span>
      ) : <button type="button" className="slink" title={t("Add a link to a site you get music from")} onClick={() => api.current.own("")} style={link}><D.Plus size={18} />{t("Add more music")}</button>}
    </div>
    {popular !== "error" && popular?.length !== 0 && (
      <section aria-label={popTitle}>
        <Head T={T} title={popTitle} onAll={popular ? () => api.current.openList({ title: popTitle, shelf: popAll ? POPULAR_ALL : POPULAR }) : undefined} />
        <div style={{ display: "grid", gridTemplateColumns: twoRows ? "minmax(0, 1fr) minmax(0, 1fr)" : "minmax(0, 1fr)", gridTemplateRows: twoRows ? "repeat(5, 62px)" : undefined, gridAutoFlow: twoRows ? "column" : undefined, columnGap: 34 }}>
          {popular ? popular.slice(0, twoRows ? 10 : 6).map((track, i) => row(track, i + 1)) : Array.from({ length: twoRows ? 10 : 6 }, (_, i) => blank(i))}
        </div>
      </section>
    )}
    {artists.length >= 3 && (
      <Reel T={T} w={w} gap={20} title={t("Popular artists")}>
        {artists.map(a => (
          <button key={a.id} type="button" className="splain" onClick={() => api.current.openList({ title: a.name, artist: a })} style={{ width: head, flexShrink: 0, textAlign: "center" }}>
            {face(a, head)}
            <span style={{ display: "block", marginTop: 8, fontSize: 16, lineHeight: "21px", ...cutOff }}>{a.name}</span>
          </button>
        ))}
      </Reel>
    )}
    {SHELVES.map(shelf)}
  </>;

  const oneList = (l: NonNullable<typeof list>) => (
    <div style={{ maxWidth: 780 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
        <Key label={t("Back")} size={42} color={T.text} onClick={() => api.current.closeList()}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M20 12H4.6M11 5.2 4.2 12l6.8 6.8" /></svg>
        </Key>
        {l.artist && face(l.artist, 46)}
        <h1 style={{ flex: 1, minWidth: 0, margin: 0, fontSize: 38, lineHeight: "48px", fontWeight: 500, letterSpacing: "-.025em", ...cutOff }}>{l.title}</h1>
      </div>
      {l.tracks.map((track, i) => (
        <Fragment key={track.id}>
          {l.query && track.source === "archive" && l.tracks[i - 1]?.source !== "archive" && <h2 style={{ margin: "20px 0 4px", fontSize: 16, lineHeight: "24px", fontWeight: 400, color: T.textSub }}>Internet Archive</h2>}
          {row(track)}
        </Fragment>
      ))}
      <div role="status" style={{ padding: "14px 0", fontSize: 18, lineHeight: "26px", color: T.textSub }}>
        {l.busy ? t("Loading…") : l.error ? t("No connection. Check your internet and try again.") : l.tracks.length === 0 ? t("Nothing found") : null}
      </div>
      {!l.busy && !l.error && (l.more
        ? <button type="button" className="slink" onClick={() => api.current.more()} style={{ height: 42, padding: "0 20px", fontSize: 17, fontWeight: 500, color: T.text, boxShadow: `inset 0 0 0 1px ${T.muted}` }}>{t("Load more")}</button>
        : l.query ? site(t("More music on Internet Archive"), "https://archive.org/search") : null)}
    </div>
  );

  return (
    <div ref={page} style={{ maxWidth: 1080, fontSize: 17 }}>
    {/* The measured box stays; what is in it is new for every list. */}
    <div className="spage" key={list ? `${list.title}|${list.query ?? ""}` : "home"}>
      {offline && (
        <p role="status" style={{ margin: "4px 0 16px", padding: "11px 0", borderTop: `1px solid ${T.muted}`, borderBottom: `1px solid ${T.muted}`, fontSize: 17, lineHeight: "24px" }}>
          {t("No internet. Your own music still plays; downloads come back when you are online.")}
        </p>
      )}
      {w === 0 ? null : list ? oneList(list) : failed && !offline ? (
        <div>
          <p style={{ margin: "8px 0 18px", fontSize: 19, lineHeight: "28px" }}>{t("No connection. Check your internet and try again.")}</p>
          <button type="button" className="slink" onClick={() => api.current.reload()} style={{ height: 44, padding: "0 22px", fontSize: 17, fontWeight: 500, background: T.accent, color: T.playBtnFg }}>{t("Try again")}</button>
        </div>
      ) : <div style={{ display: "flex", flexDirection: "column", gap: 34 }}>{home()}</div>}
      <footer style={{ marginTop: 40, fontSize: 15, lineHeight: "22px", color: T.textSub }}>
        {t("Music from Audius and the Internet Archive. Only songs that may be shared freely, with the artist's name kept on them.")}
        {/* Audius' API terms ask apps to give their users these. */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0 22px", marginTop: 4 }}>
          {([
            [t("Audius privacy policy"), "https://audius.co/legal/privacy-policy"],
            [t("Audius API terms"), "https://audius.co/legal/api-terms"],
            ["Open Music License", "https://openaudiofoundation.org/open-music-license.pdf"],
          ] as const).map(([label, url]) => (
            <button key={url} type="button" className="slink" onClick={() => api.current.site(url)} style={{ padding: "4px 0", fontSize: 15, color: T.textSub, textDecoration: "underline", textDecorationThickness: 1, textUnderlineOffset: 4 }}>{label}</button>
          ))}
        </div>
      </footer>
    </div>
    </div>
  );
});

/** The song from Discover that is on the turntable, in the bottom line: whose
 *  it is and under which licence, where in it the needle is, and its download. */
export function GuestStrip({ T, g, skin, disc, ground, room }: { T: T; g: Guest; skin: VinylSkin; disc: boolean; ground: "dark" | "light"; room: number }) {
  const [drag, setDrag] = useState<number | null>(null);
  const pos = drag ?? g.pos, clock = room > 390;
  const put = () => { if (drag !== null) { g.seek(drag); setDrag(null); } };
  return (
    <div data-fly="" className="spage" style={{ position: "relative", display: "flex", alignItems: "center", gap: 2, minWidth: 0, width: room, paddingBottom: 8, color: T.text }}>
      <span data-cover="" style={{ flexShrink: 0, marginRight: 11, borderRadius: "50%" }}><BigRecord R={21} skin={skin} photo={g.art} disc={disc} on={g.playing && !g.loading} ground={ground} label={0.36} /></span>
      <span style={{ minWidth: 0, flex: 1 }}>
        <span style={{ display: "block", fontSize: 17, lineHeight: "22px", fontWeight: 500, ...cutOff }}>{g.title}</span>
        <button type="button" className="splain slink sout-link" onClick={g.open} title={`${g.credit}, ${g.source}`} aria-label={`${g.credit}, ${g.source}`}
          style={{ display: "flex", alignItems: "center", gap: 5, maxWidth: "100%", fontSize: 14, lineHeight: "18px", color: T.textSub }}><span style={cutOff}>{g.credit}</span><Arrow /></button>
      </span>
      {clock && <span style={{ fontSize: 15, color: T.textSub, fontVariantNumeric: "tabular-nums", flexShrink: 0, margin: "0 6px 0 14px" }}>{time(pos)} / {time(g.length)}</span>}
      <Key label={g.playing ? t("Pause") : t("Play")} size={38} onClick={g.toggle}>{g.playing && g.loading ? <D.Wait size={22} /> : g.playing ? <D.Pause size={22} /> : <D.Play size={22} />}</Key>
      <Get got={g.got} size={40} color={T.text} off={T.muted} onGet={g.get} />
      {/* Along the whole strip, so there is something to aim at. */}
      <input type="range" className="sline" min={0} max={Math.max(1, Math.round(g.length))} step={1} value={Math.min(g.length, pos)} aria-label={t("Position")} aria-valuetext={`${time(pos)} / ${time(g.length)}`}
        onChange={e => setDrag(Number(e.target.value))} onPointerUp={put} onKeyUp={put} onBlur={put}
        style={{ position: "absolute", left: 0, bottom: -13, width: "100%", ["--on" as string]: T.text, ["--off" as string]: T.sliderBg, ["--at" as string]: `${g.length ? pos / g.length * 100 : 0}%` }} />
    </div>
  );
}
