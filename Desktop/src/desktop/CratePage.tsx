import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import type { T } from "../themes";
import type { Playlist, SmartPlaylist, SmartPlaylistId, Song } from "../types";
import type { VinylSkin } from "../look";
import type { ToastAction } from "../components/Toast";
import { CropSheet } from "../lazySheets";
import { CROP_SOURCE_PX, hasWords, indexById, readCoverPhoto } from "../utils";
import { t, tn } from "../i18n";
import { BigRecord } from "./BigRecord";
import { Key } from "./BigSong";
import { CrateIndex } from "./CrateIndex";
import { D } from "./DeckIcons";
import { NowStrip } from "./FootLine";
import { PopMenu, type PopItem } from "./PopMenu";
import { CLOTHS, PHOTO_CLOTH, clothsFor, type Cloth } from "./Sleeve";
import { FOOT_H, clamp, type Crate } from "./deck";
import { fitBlock, widthPerPx } from "./fit";
import { menuSpot, type Spot } from "./pointer";
import { still } from "./spin";

// ─── THE PLAYLISTS ───────────────────────────────────────────────────────────
// Every playlist is a record sleeve in a crate: the one in front is open, with
// its songs beside it, and of the others the top edge shows. The wheel, a
// finger, a click on an edge and Page Up and Down go through them: up is to the
// one that stands above, and down brings one up from below. Your own come first,
// in the order they were put in, then the four MPTree keeps by itself, and after
// the last one the first again.

/** What is being done with several songs at once. App draws the bar for it. */
export type CratePick = {
  ids: ReadonlySet<string>; songs: Song[]; source: string;
  /** Takes these out of the playlist; only where they can be. */
  out?: (ids: ReadonlySet<string>) => void;
  set: (ids: ReadonlySet<string>) => void; close: () => void;
};
export type CrateMore = {
  playlists: Playlist[]; smart: SmartPlaylist[]; library: Song[];
  /** Where the music comes from: "pl:<id>", "smart:<id>", or null. */
  source: string | null;
  lengthOf: (s: Song) => number;
  onChange: (list: Playlist[]) => void;
  onPlay: (list: Song[], shuffle: boolean, source: string) => void;
  onPlaySong: (s: Song, list: Song[], source: string) => void;
  onMenu: (s: Song, play: () => void, out?: { name: string; take: () => void }) => void;
  onShare: (name: string, ids: string[]) => void;
  onToast: (msg: string, action?: ToastAction) => void;
  onPicking: (on: boolean) => void;
  /** The keys App does not use itself on this page. True: it was for here. */
  keys: RefObject<((e: KeyboardEvent) => boolean) | null>;
  bar: (p: CratePick) => ReactNode;
};

export type CrateItem = { key: string; id: string; own: boolean; name: string; ids: string[]; photo?: string; cloth: Cloth };

const SMART_CLOTH: Record<SmartPlaylistId, number> = { favorites: 6, recentlyPlayed: 2, mostPlayed: 1, lastAdded: 0 };
const KEEP = "mptree_desktop_crate";
const DRAFT = "draft";
const mod = (a: number, n: number) => ((a % n) + n) % n;
const kept = () => { try { return localStorage.getItem(KEEP); } catch { return null; } };

/** "1 h 32 min", for all the songs together. */
function together(ms: number): string {
  const min = Math.round(ms / 60000), h = Math.floor(min / 60);
  return h > 0 ? t("{h} h {m} min", { h, m: min % 60 }) : t("{n} min", { n: Math.max(1, min) });
}

export function CratePage({ T, H, lay, c, song, songName, songArtist, isPlaying, shuffled, skin, photo, disc, ground, nameOf, artistOf, timeOf, likedOf, onLike, onToggle, onSkip, onOpenPlaying }: {
  T: T; H: number; lay: Crate; c: CrateMore;
  song: Song | null; songName: string; songArtist: string; isPlaying: boolean; shuffled: boolean;
  skin: VinylSkin; photo?: string; disc: boolean; ground: "dark" | "light";
  nameOf: (s: Song) => string; artistOf: (s: Song) => string; timeOf: (s: Song) => string; likedOf: (s: Song) => boolean;
  onLike: (s: Song) => void; onToggle: () => void; onSkip: (dir: 1 | -1) => void; onOpenPlaying: () => void;
}) {
  // ── What is in the crate ──────────────────────────────────────────────────
  // The new one that has no name yet: the id it is going to have.
  const [draft, setDraft] = useState<string | null>(null);
  const all = useMemo<CrateItem[]>(() => {
    const cloths = clothsFor([...c.playlists.map(p => p.id), ...(draft ? [draft] : [])]);
    return [
      ...c.playlists.map((p, i) => ({ key: `pl:${p.id}`, id: p.id, own: true, name: p.name, ids: p.songIds, photo: p.coverPhoto, cloth: p.coverPhoto ? PHOTO_CLOTH : cloths[i] })),
      ...(draft ? [{ key: DRAFT, id: DRAFT, own: true, name: "", ids: [], cloth: cloths[cloths.length - 1] }] : []),
      ...c.smart.map(p => ({ key: `smart:${p.id}`, id: p.id, own: false, name: p.name, ids: p.songIds, cloth: CLOTHS[SMART_CLOTH[p.id] ?? 0] })),
    ];
  }, [c.playlists, c.smart, draft]);
  const n = all.length;
  const byId = useMemo(() => indexById(c.library), [c.library]);

  // ── Which one is in front ─────────────────────────────────────────────────
  // Counted on without end, so going past the last one is a step like any
  // other. `was` is where it was before the step that is being made.
  const [key, setKey] = useState(() => {
    const has = (k: string | null) => !!k && all.some(i => i.key === k);
    return has(c.source) ? c.source! : has(kept()) ? kept()! : (all.find(i => i.ids.some(id => byId.has(id))) ?? all[0]).key;
  });
  const [v, setV] = useState(() => Math.max(0, all.findIndex(i => i.key === key)));
  const [was, setWas] = useState(v);
  const at = all.findIndex(i => i.key === key);
  const here = at >= 0 ? at : Math.min(mod(v, n), n - 1);
  // The list changed: counted anew from where it is now, without a step.
  const fresh = mod(v, n) !== here;
  const V = fresh ? here : v, before = fresh ? here : was;
  useLayoutEffect(() => {
    if (fresh) { setV(here); setWas(here); }
    if (at < 0) setKey(all[here].key);
  }, [fresh, here, at, all]);
  const item = all[here];
  useEffect(() => { if (item.key !== DRAFT) try { localStorage.setItem(KEEP, item.key); } catch { /* private mode */ } }, [item.key]);
  useEffect(() => {
    if (was === v) return;
    const id = setTimeout(() => setWas(v), 520);
    return () => clearTimeout(id);
  }, [v, was]);
  const go = useCallback((to: number) => {
    setWas(Math.max(to - 7, Math.min(to + 7, V)));
    setV(to); setKey(all[mod(to, n)].key);
  }, [V, all, n]);
  const jump = (k: string) => {
    const i = all.findIndex(x => x.key === k);
    if (i < 0) return;
    // The short way round.
    let d = i - here;
    if (Math.abs(d) > n / 2) d -= Math.sign(d) * n;
    if (d) go(V + d);
  };

  const songs = useMemo(() => item.ids.map(id => byId.get(id)).filter((s): s is Song => !!s), [item.ids, byId]);
  const long = useMemo(() => songs.reduce((sum, s) => sum + c.lengthOf(s), 0), [songs]); // eslint-disable-line react-hooks/exhaustive-deps
  const source = item.key;
  const playingHere = !!song && c.source === source;

  // ── What is being done here ───────────────────────────────────────────────
  const [naming, setNaming] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [picked, setPicked] = useState<ReadonlySet<string> | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [menu, setMenu] = useState<Spot | null>(null);
  const [index, setIndex] = useState(false);
  const [crop, setCrop] = useState<string | null>(null);
  const file = useRef<HTMLInputElement | null>(null);
  const list = useRef<HTMLDivElement | null>(null);
  const lastPick = useRef<string | null>(null);
  const openNext = useRef(false);
  useLayoutEffect(() => {
    setFocus(null); setPicked(null); lastPick.current = null;
    setAdding(openNext.current); openNext.current = false;
    if (list.current) list.current.scrollTop = 0;
  }, [item.key]);
  useEffect(() => { c.onPicking(!!picked); }, [!!picked]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => c.onPicking(false), []); // eslint-disable-line react-hooks/exhaustive-deps

  const lists = useRef(c.playlists);
  useLayoutEffect(() => { lists.current = c.playlists; });
  const change = (id: string, to: (p: Playlist) => Playlist) => c.onChange(lists.current.map(p => (p.id === id ? to(p) : p)));

  const create = () => { setIndex(false); setDraft(String(Date.now())); setNaming(""); setKey(DRAFT); };
  // The draft is in the list one drawing later: step to it then.
  useLayoutEffect(() => {
    if (!draft || key !== DRAFT) return;
    const i = all.findIndex(x => x.key === DRAFT);
    if (i >= 0 && mod(v, n) !== i) { setWas(i - 1); setV(i); }
  }, [draft]); // eslint-disable-line react-hooks/exhaustive-deps
  const doneNaming = (save: boolean) => {
    if (naming === null) return;
    const name = naming.trim();
    setNaming(null);
    if (item.key === DRAFT) {
      if (save && name && draft) {
        const id = draft;
        openNext.current = true;
        c.onChange([...lists.current, { id, name, songIds: [], createdAt: Date.now() }]);
        setKey(`pl:${id}`);
      } else setKey(kept() ?? all[0].key);
      setDraft(null);
    } else if (save && name && name !== item.name) change(item.id, p => ({ ...p, name }));
  };
  const remove = (id: string) => {
    const i = lists.current.findIndex(p => p.id === id), gone = lists.current[i];
    if (!gone) return;
    c.onChange(lists.current.filter(p => p.id !== id));
    c.onToast(t("Playlist deleted"), { label: t("Undo"), onClick: () => {
      const now = lists.current.filter(p => p.id !== id);
      c.onChange([...now.slice(0, i), gone, ...now.slice(i)]);
      setKey(`pl:${id}`);
    } });
  };
  const take = (ids: ReadonlySet<string>) => {
    const p = lists.current.find(x => x.id === item.id);
    if (!item.own || !p || !ids.size) return;
    const order = p.songIds;
    change(p.id, x => ({ ...x, songIds: x.songIds.filter(id => !ids.has(id)) }));
    c.onToast(tn(ids.size, "{n} song out of this playlist", "{n} songs out of this playlist"), { label: t("Undo"), onClick: () => {
      // Back where they were, with what has been added since after them.
      change(p.id, x => ({ ...x, songIds: [...order, ...x.songIds.filter(id => !order.includes(id))] }));
    } });
  };
  const put = (ids: string[], inside: boolean) => {
    if (inside) change(item.id, p => { const has = new Set(p.songIds); return { ...p, songIds: [...p.songIds, ...ids.filter(id => !has.has(id))] }; });
    else { const off = new Set(ids); change(item.id, p => ({ ...p, songIds: p.songIds.filter(id => !off.has(id)) })); }
  };
  const move = (from: number, to: number) => {
    // Among all of its songs, the ones not on this computer yet included.
    const s = songs[from], goal = songs[to];
    if (!s || !goal || from === to) return;
    change(item.id, p => {
      const rest = p.songIds.filter(id => id !== s.id);
      rest.splice(rest.indexOf(goal.id) + (to > from ? 1 : 0), 0, s.id);
      return { ...p, songIds: rest };
    });
  };

  const play = (s: Song) => { if (song?.id === s.id && playingHere) onToggle(); else c.onPlaySong(s, songs, source); };
  const pick = (s: Song, range: boolean) => {
    const next = new Set(picked ?? []);
    const a = range && lastPick.current ? songs.findIndex(x => x.id === lastPick.current) : -1, b = songs.findIndex(x => x.id === s.id);
    if (a >= 0) for (let i = Math.min(a, b); i <= Math.max(a, b); i++) next.add(songs[i].id);
    else if (next.has(s.id)) next.delete(s.id); else next.add(s.id);
    lastPick.current = s.id;
    setPicked(next);
  };
  const openMenu = (s: Song) => c.onMenu(s, () => c.onPlaySong(s, songs, source), item.own ? { name: item.name, take: () => take(new Set([s.id])) } : undefined);

  // ── The keyboard ──────────────────────────────────────────────────────────
  const row = Math.round(clamp(H * 0.0612, 38, 62));
  const show = (i: number) => {
    const el = list.current;
    if (!el) return;
    if (i * row < el.scrollTop + 16) el.scrollTop = i * row - 16;
    else if ((i + 1) * row > el.scrollTop + el.clientHeight - 34) el.scrollTop = (i + 1) * row - el.clientHeight + 34;
  };
  useLayoutEffect(() => {
    c.keys.current = e => {
      if (e.key === "Escape") {
        if (index) { setIndex(false); return true; }
        if (adding) { setAdding(false); return true; }
        if (picked) { setPicked(null); return true; }
        if (focus) { setFocus(null); return true; }
        return false;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") { if (!adding && songs.length) setPicked(new Set(songs.map(s => s.id))); return true; }
      if (e.key === "PageUp") { go(V + 1); return true; }
      if (e.key === "PageDown") { go(V - 1); return true; }
      if (e.key === "F2" && item.own) { setNaming(item.name); return true; }
      if (adding) return false;
      const i = songs.findIndex(s => s.id === focus);
      if (songs.length && (e.key === "Home" || e.key === "End")) {
        const to = e.key === "Home" ? 0 : songs.length - 1;
        setFocus(songs[to].id); show(to);
        return true;
      }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (!songs.length) return true;
        const from = i >= 0 ? i : playingHere ? songs.findIndex(s => s.id === song?.id) : -1;
        const to = clamp(from < 0 ? 0 : from + (e.key === "ArrowDown" ? 1 : -1), 0, songs.length - 1);
        setFocus(songs[to].id); show(to);
        return true;
      }
      if (i < 0) return false;
      if (e.key === "Enter") { if (picked) pick(songs[i], false); else play(songs[i]); return true; }
      if (e.key === "Delete" && item.own) { take(new Set([songs[i].id])); setFocus((songs[i + 1] ?? songs[i - 1])?.id ?? null); return true; }
      return false;
    };
    return () => { c.keys.current = null; };
  });
  // The song that is on, when it is in here: in view from the start.
  useLayoutEffect(() => {
    if (!playingHere || adding) return;
    const i = songs.findIndex(s => s.id === song?.id);
    const el = list.current;
    if (i >= 0 && el && ((i + 1) * row > el.scrollTop + el.clientHeight - 20 || i * row < el.scrollTop)) el.scrollTop = Math.max(0, (i + 0.5) * row - el.clientHeight / 2);
  }, [song?.id, playingHere, item.key, adding]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── The wheel and a finger, over the sleeves ──────────────────────────────
  const roll = useRef({ sum: 0, at: 0, step: 0, y: 0 });
  const rolled = (d: number, each: number) => {
    const r = roll.current, now = performance.now();
    if (now - r.at > 260 || Math.sign(d) !== Math.sign(r.sum)) r.sum = 0;
    r.at = now; r.sum += d;
    if (Math.abs(r.sum) < each || now - r.step < 90) return;
    r.step = now;
    const down = Math.sign(r.sum);
    r.sum = 0;
    if (naming === null) go(V - down);
  };

  // ── The sleeves ───────────────────────────────────────────────────────────
  // More of them than there is room for: the last edge is a card with the lot.
  const card = n - 1 > lay.behind && lay.behind >= 3;
  const deep = card ? lay.behind - 1 : lay.behind;
  const tall = H - lay.y + 48;
  const spot = (k: number) => {
    const j = Math.min(k, deep + 1);
    const w = lay.width - Math.max(0, j) * lay.less;
    return { x: lay.left + (lay.width - w) / 2, w, y: k < 0 ? H + 30 + 100 * lay.s : k === 0 ? lay.y : lay.y - 44 - Math.min(k, deep) * lay.step, o: k > deep ? 0 : 1 };
  };
  const from = Math.min(V, before) - 1, to = Math.max(V, before) + deep + 1;
  const shown: number[] = [];
  for (let p = Math.max(from, V - 8); p <= Math.min(to, V + deep + 8); p++) shown.push(p);
  const moving = before !== V && !still();

  const s = clamp(Math.min(lay.s, (H - lay.y) / 400), 0.42, 1.7);
  const strip = clamp(lay.step * 0.375, 15, 25);
  const ownMenu: PopItem[] = [
    { id: "add", icon: <D.Plus size={18} />, label: t("Add songs"), onClick: () => setAdding(true) },
    { id: "name", icon: <D.Edit size={18} />, label: t("Rename"), note: "F2", onClick: () => setNaming(item.name) },
    { id: "photo", icon: <D.Image size={18} />, label: item.photo ? t("Change photo") : t("Add photo"), onClick: () => file.current?.click() },
    ...(item.photo ? [{ id: "nophoto", icon: <D.Close size={17} />, label: t("Remove photo"), onClick: () => {
      const old = item.photo, id = item.id;
      change(id, p => ({ ...p, coverPhoto: undefined }));
      c.onToast(t("Photo removed"), { label: t("Undo"), onClick: () => change(id, p => ({ ...p, coverPhoto: old })) });
    } }] : []),
    "line",
  ];
  const items: PopItem[] = [
    ...(item.own ? ownMenu : []),
    { id: "pick", icon: <D.Check size={18} />, label: t("Select songs"), disabled: !songs.length, onClick: () => { setAdding(false); setPicked(new Set()); } },
    { id: "share", icon: <D.Share size={18} />, label: t("Share playlist"), disabled: !songs.length, onClick: () => c.onShare(item.name, songs.map(x => x.id)) },
    { id: "all", icon: <D.List size={18} />, label: t("All playlists"), onClick: () => setIndex(true) },
    ...(item.own ? ["line" as const, { id: "gone", icon: <D.Bin size={18} />, label: t("Delete playlist"), danger: true, onClick: () => remove(item.id) }] : []),
  ];

  const bottom = FOOT_H + (song ? 74 : 0);
  return (
    <div className="spage" style={{ position: "absolute", inset: 0, zIndex: 3, overflow: "hidden", color: T.text }}>
      <div data-tour="d-crate" onWheel={e => rolled(e.deltaY, 40)} style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: lay.left + lay.width + 12, isolation: "isolate", textShadow: "none" }}
        onTouchStart={e => { roll.current.y = e.touches[0].clientY; }}
        onTouchMove={e => { const y = e.touches[0].clientY; rolled(roll.current.y - y, 46); roll.current.y = y; }}>
        {card && (() => { const p = spot(lay.behind); const y = lay.y - 44 - lay.behind * lay.step; return (
          <button type="button" className="splain" aria-label={t("All playlists")} onClick={() => setIndex(true)} style={{
            position: "absolute", left: p.x, top: y, width: p.w, height: lay.step + 20, zIndex: 0, background: T.bg, color: T.textSub, boxShadow: `inset 0 0 0 1.5px ${T.border}`,
            display: "flex", alignItems: "flex-start", padding: `0 ${strip}px`, fontSize: strip, lineHeight: `${lay.step}px`,
          }}>{t("All playlists")}<span style={{ marginLeft: "auto", fontVariantNumeric: "tabular-nums" }}>{n}</span></button>
        ); })()}
        {shown.map(p => {
          const i = all[mod(p, n)], k = p - V;
          const count = i.key === item.key ? songs.length : i.ids.reduce((m, id) => m + (byId.has(id) ? 1 : 0), 0);
          const live = !!song && c.source === i.key;
          return (
            <SleeveCard key={p} k={k} born={p - before} spot={spot} moving={moving} tall={tall} zero={60 - k} ground={ground} item={i}
              onFront={() => go(p)}
              strip={
                <span style={{ display: "flex", alignItems: "center", height: lay.step, padding: `0 ${i.cloth.tab ? strip * 0.55 : strip}px`, fontSize: strip, color: i.cloth.ink }}>
                  <Tab c={i.cloth}><span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{i.name}</span></Tab>
                  <span style={{ flex: 1, minWidth: 18 }} />
                  <Tab c={i.cloth}>{live && <span style={{ marginRight: 10, display: "grid" }}><D.Volume size={strip * 0.9} low={!isPlaying} /></span>}<span style={{ fontVariantNumeric: "tabular-nums" }}>{count}</span></Tab>
                </span>
              }
              name={`${i.name}, ${tn(count, "{n} song", "{n} songs")}`}
              record={k <= 0 && k >= -1 && (
                <div className="sout" style={{ position: "absolute", left: 426 * lay.s, top: 0, transform: `translateY(${-(live ? Math.min(lay.step + 34, 96) : 58) * lay.s}px)` }}>
                  <BigRecord R={198 * lay.s} skin={skin} on={live && isPlaying} ground={ground} />
                </div>
              )}
            >
              {k <= 0 && (
                <Front T={T} i={i} s={s} width={lay.width} room={H - lay.y} count={count} long={k === 0 ? long : 0} naming={k === 0 ? naming : null} live={live} isPlaying={isPlaying} shuffled={shuffled}
                  onNaming={setNaming} onNamed={doneNaming} onRename={i.own && k === 0 ? () => setNaming(i.name) : undefined}
                  onPlay={() => (live ? onToggle() : c.onPlay(songs, false, source))} onShuffle={() => c.onPlay(songs, true, source)}
                  onAdd={i.own ? () => setAdding(true) : undefined} onMenu={() => setMenu(menuSpot())} />
              )}
            </SleeveCard>
          );
        })}
      </div>

      <section style={{ position: "absolute", left: lay.col.x, top: lay.col.top, width: lay.col.w, bottom, display: "flex", flexDirection: "column" }}>
        {adding && item.own && item.key !== DRAFT
          ? <AddSongs T={T} row={row} library={c.library} inside={item.ids} nameOf={nameOf} artistOf={artistOf} onPut={put} onDone={() => setAdding(false)} />
          : (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: 14, height: 54, flexShrink: 0, color: T.textSub, fontSize: 17 }}>
                {/* In a small window, in some languages, only the button fits. */}
                {(widthPerPx(t("In this playlist"), 400) + widthPerPx(t("New playlist"), 400)) * 17 + 46 < lay.col.w && <span style={{ whiteSpace: "nowrap" }}>{t("In this playlist")}</span>}
                <button type="button" className="slink" onClick={create} style={{ marginLeft: "auto", height: 44, display: "flex", alignItems: "center", gap: 8, color: T.text, fontSize: 17, padding: 0, flexShrink: 0 }}><D.Plus size={18} />{t("New playlist")}</button>
              </div>
              {songs.length === 0 ? (
                <div style={{ paddingTop: 10, fontSize: 19, lineHeight: 1.45, color: T.textSub }}>
                  {item.own ? t("No songs yet") : item.id === "favorites" ? t("Click the heart of a song, and it shows up here.") : item.id === "lastAdded" ? t("New songs will show up here") : t("Play a song and it'll show up here")}
                  {item.own && item.key !== DRAFT && <button type="button" className="slink" onClick={() => setAdding(true)} style={{ marginTop: 14, height: 44, display: "flex", alignItems: "center", gap: 8, color: T.text, fontSize: 19, fontWeight: 500, padding: 0 }}><D.Plus size={20} />{t("Add songs")}</button>}
                </div>
              ) : (
                <Rows key={item.key} T={T} box={list} count={songs.length} row={row} label={item.name} onMove={item.own && !picked ? move : undefined}
                  foot={item.own && !picked && (
                    <button type="button" className="slink" onClick={() => setAdding(true)} style={{ height: row, display: "flex", alignItems: "center", gap: 10, padding: 0, color: T.textSub, fontSize: clamp(row * 0.36, 15, 21) }}><D.Plus size={18} />{t("Add songs")}</button>
                  )}
                  draw={(i, grip) => {
                    const x = songs[i], on = playingHere && song?.id === x.id, name = nameOf(x), chosen = picked?.has(x.id) ?? false, liked = likedOf(x);
                    const sign: React.CSSProperties = { width: 32, height: 34, display: "grid", placeItems: "center", color: T.textSub };
                    return (
                      <div id={`crate-${i}`} role="option" aria-selected={picked ? chosen : focus === x.id} aria-label={`${name}, ${artistOf(x)}`} className={`srow${focus === x.id ? " is-focus" : ""}${on ? " is-on" : ""}`}
                        onClick={e => { if (picked || e.ctrlKey || e.metaKey || e.shiftKey) pick(x, e.shiftKey); else setFocus(x.id); }}
                        onDoubleClick={e => { if (!picked && !e.ctrlKey && !e.shiftKey) play(x); }}
                        onContextMenu={e => { e.preventDefault(); if (picked) return; setFocus(x.id); openMenu(x); }}
                        style={{ position: "relative", height: row, paddingLeft: 36, marginLeft: -36, display: "flex", alignItems: "center", gap: 14, cursor: "default" }}>
                        <span style={{ position: "absolute", left: 0, top: 0, width: 28, height: "100%", display: "flex", alignItems: "center", justifyContent: "flex-end" }}>
                          {picked ? (
                            <span style={{ width: 19, height: 19, borderRadius: "50%", display: "grid", placeItems: "center", color: "#fff", background: chosen ? T.violet : "transparent", boxShadow: chosen ? "none" : `inset 0 0 0 1.5px ${T.textSub}` }}>{chosen && <D.Check size={13} />}</span>
                          ) : (
                            <button type="button" className="splain sgo" tabIndex={-1} aria-label={t("Play {name}", { name })} title={t("Play")} onClick={e => { e.stopPropagation(); play(x); }} onDoubleClick={e => e.stopPropagation()} style={{ padding: 4, color: T.text }}>
                              {on && isPlaying ? <D.Volume size={15} /> : <D.Play size={14} />}
                            </button>
                          )}
                        </span>
                        <span className={picked ? undefined : "sgive"} style={{ ["--give" as string]: `${Math.ceil(92 - 2.9 * clamp(row * 0.29, 14, 18))}px`, flex: 1, minWidth: 0, height: row, lineHeight: `${row}px`, display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: 14, whiteSpace: "nowrap", overflow: "hidden" }}>
                          <span style={{ maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", fontSize: clamp(row * 0.436, 17, 27), fontWeight: on ? 500 : 400, letterSpacing: "-.005em" }}>{name}</span>
                          <span style={{ flex: "1 1 5em", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", fontSize: clamp(row * 0.29, 14, 18), color: T.textSub }}>{artistOf(x)}</span>
                        </span>
                        {!picked && (
                          <span className="sover" style={{ position: "absolute", right: 0, top: 0, height: "100%", display: "flex", alignItems: "center" }}>
                            {grip}
                            <button type="button" className="splain" tabIndex={-1} aria-pressed={liked} aria-label={liked ? t("Unlike") : t("Like")} title={liked ? t("Unlike") : t("Like")} onClick={e => { e.stopPropagation(); onLike(x); }} onDoubleClick={e => e.stopPropagation()} style={{ ...sign, color: liked ? T.text : T.textSub }}><D.Heart size={18} on={liked} /></button>
                            <button type="button" className="splain" tabIndex={-1} aria-label={t("More options for {name}", { name })} title={t("More options for {name}", { name })} onClick={e => { e.stopPropagation(); setFocus(x.id); openMenu(x); }} onDoubleClick={e => e.stopPropagation()} style={sign}><D.More size={19} /></button>
                          </span>
                        )}
                        <span className={picked ? undefined : "sunder"} style={{ fontSize: clamp(row * 0.29, 14, 18), color: T.textSub, fontVariantNumeric: "tabular-nums", minWidth: "2.9em", textAlign: "right" }}>{timeOf(x)}</span>
                      </div>
                    );
                  }} />
              )}
            </>
          )}
      </section>

      {song && (
        <div style={{ position: "absolute", left: lay.col.x, bottom: FOOT_H + 4, width: lay.col.w }}>
          <NowStrip T={T} name={songName} artist={songArtist} skin={skin} photo={photo} disc={disc} ground={ground} isPlaying={isPlaying} room={lay.col.w} full onOpen={onOpenPlaying} onToggle={onToggle} onSkip={onSkip} />
        </div>
      )}

      {menu && <PopMenu T={T} at={menu} label={item.name} items={items} onClose={() => setMenu(null)} />}
      {index && (
        <CrateIndex T={T} x={lay.left} top={lay.col.top} w={Math.min(lay.width, 460)} maxH={H - lay.col.top - 30} items={all.filter(i => i.key !== DRAFT)} current={item.key} countOf={i => i.ids.reduce((m, id) => m + (byId.has(id) ? 1 : 0), 0)}
          onOpen={k => { setIndex(false); jump(k); }} onRemove={remove} onNew={create} onClose={() => setIndex(false)}
          onOrder={ids => { const map = new Map(lists.current.map(p => [p.id, p])); c.onChange(ids.map(id => map.get(id)).filter((p): p is Playlist => !!p)); }} />
      )}
      {picked && c.bar({ ids: picked, songs, source, out: item.own ? take : undefined, set: setPicked, close: () => setPicked(null) })}
      <input ref={file} type="file" accept="image/*" style={{ display: "none" }} onChange={e => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (f) readCoverPhoto(f, CROP_SOURCE_PX).then(setCrop).catch(() => {});
      }} />
      {crop && <CropSheet src={crop} T={T} onCancel={() => setCrop(null)} onUse={url => { setCrop(null); change(item.id, p => ({ ...p, coverPhoto: url })); }} />}
    </div>
  );
}

/** Words on a sleeve that would swallow them: on a label of their own. */
function Tab({ c, children }: { c: Cloth; children: ReactNode }) {
  return <span style={{ display: "flex", alignItems: "center", minWidth: 0, ...(c.tab ? { background: c.tab, padding: "0 .5em", height: "1.75em" } : null) }}>{children}</span>;
}

/** One sleeve, `k` places from the front. */
function SleeveCard({ k, born, spot, moving, tall, zero, ground, item, strip, name, record, onFront, children }: {
  k: number; born: number; spot: (k: number) => { x: number; y: number; w: number; o: number }; moving: boolean; tall: number; zero: number; ground: "dark" | "light";
  item: CrateItem; strip: ReactNode; name: string; record: ReactNode; onFront: () => void; children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const p = spot(k), c = item.cloth;
  const EASE = "cubic-bezier(.22, 1, .36, 1)";
  const glide = moving ? `transform .44s ${EASE}, width .44s ${EASE}, opacity .22s` : "none";
  // One that was not drawn before comes from where it was then.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !moving || born === k) return;
    const a = spot(born);
    el.style.transition = "none";
    el.style.transform = `translate3d(${a.x}px, ${a.y}px, 0)`; el.style.width = `${a.w}px`; el.style.opacity = String(a.o);
    void el.offsetWidth;
    el.style.transition = glide;
    el.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`; el.style.width = `${p.w}px`; el.style.opacity = String(p.o);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Told from the ground it stands on by a line, where it is nearly the same.
  const line = c.line && (ground === "dark") === (c.ink === "#fff") ? `inset 0 0 0 1.5px ${c.line}` : "";
  const back = k > 0;
  return (
    <div ref={ref} className={back ? "scrate" : undefined} aria-hidden={k < 0 || p.o === 0 || undefined} style={{
      position: "absolute", left: 0, top: 0, width: p.w, height: tall, transform: `translate3d(${p.x}px, ${p.y}px, 0)`, opacity: p.o, transition: glide, zIndex: zero, pointerEvents: k < 0 || p.o === 0 ? "none" : undefined,
    }}>
      {record}
      <div className="scloth" style={{
        position: "absolute", inset: 0, overflow: "hidden", background: item.photo ? `center/cover no-repeat url("${item.photo}")` : c.bg, color: c.ink,
        boxShadow: [line, k <= 0 ? "0 -14px 30px rgba(0,0,0,.4)" : ""].filter(Boolean).join(", ") || undefined,
      }}>
        {c.marble && <img src="/marble-big.webp" alt="" draggable={false} style={{ position: "absolute", left: "-18%", top: "-62%", width: "136%", maxWidth: "none", pointerEvents: "none" }} />}
        {back
          ? <button type="button" className="splain" onClick={onFront} aria-label={name} style={{ position: "absolute", left: 0, top: 0, width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "flex-start", color: c.ink }}>{strip}</button>
          : children}
      </div>
    </div>
  );
}

/** The front sleeve: its name as large as it goes, and what plays it. */
function Front({ T, i, s, width, room, count, long, naming, live, isPlaying, shuffled, onNaming, onNamed, onRename, onPlay, onShuffle, onAdd, onMenu }: {
  T: T; i: CrateItem; s: number; width: number; room: number; count: number; long: number; naming: string | null; live: boolean; isPlaying: boolean; shuffled: boolean;
  onNaming: (v: string) => void; onNamed: (save: boolean) => void; onRename?: () => void;
  onPlay: () => void; onShuffle: () => void; onAdd?: () => void; onMenu: () => void;
}) {
  const c = i.cloth, paper = c.tab ?? c.bg;
  const main = clamp(Math.round(60 * s), 44, 78), key = clamp(Math.round(48 * s), 38, 58), icon = clamp(Math.round(24 * s), 19, 30);
  const side = clamp(36 * s, 20, 60), top = clamp(26 * s, 14, 44), gap = clamp(34 * s, 12, 52);
  const inner = width - 2 * side - (c.tab ? 2 * side : 0);
  const high = room - top * (c.tab ? 3 : 1) - gap - main - 22;
  const words = naming ?? i.name;
  const fit = useMemo(() => {
    const one = fitBlock(words || t("Playlist name"), inner, high, 176 * s, 24, 1);
    if (naming !== null) return { ...one, size: Math.min(one.size, 132 * s) };
    const more = fitBlock(words, inner, high, 132 * s, 24, 3);
    return one.size >= more.size ? one : more;
  }, [words, inner, high, s, naming]);
  const line = Math.round(fit.size * (fit.lines === 1 ? 1.06 : 0.94));
  const title: React.CSSProperties = { marginTop: 0, marginRight: 0, marginBottom: 0, marginLeft: -fit.size * 0.055, fontSize: fit.size, lineHeight: `${line}px`, fontWeight: 500, letterSpacing: "-.035em" };
  const plain = { color: c.ink };
  return (
    <div className="spage" style={c.tab
      ? { position: "absolute", left: side, top, maxWidth: width - 2 * side, boxSizing: "border-box", padding: `${top}px ${side}px`, background: paper, color: c.ink }
      : { position: "absolute", left: side, right: side, top, color: c.ink }}>
      {naming !== null ? (
        <h1 style={{ ...title, width: inner }}>
          <input className="snaming" autoFocus value={naming} placeholder={t("Playlist name")} aria-label={t("Playlist name")} spellCheck={false} maxLength={120}
            onFocus={e => e.currentTarget.select()} onChange={e => onNaming(e.target.value)} onBlur={() => onNamed(true)}
            onKeyDown={e => { if (e.key === "Enter") onNamed(true); else if (e.key === "Escape") onNamed(false); else return; e.preventDefault(); e.stopPropagation(); }}
            style={{ height: line * 1.12 }} />
        </h1>
      ) : (
        <h1 onDoubleClick={onRename} title={i.name} style={{ ...title, maxHeight: line * fit.lines + fit.size * 0.4, overflow: "hidden", overflowWrap: "anywhere", display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: fit.lines, paddingTop: ".2em", marginTop: "-.2em", paddingBottom: ".2em", marginBottom: "-.2em" }}>{i.name}</h1>
      )}
      <div className="splays" style={{ display: "flex", alignItems: "center", gap: clamp(10 * s, 4, 16), marginTop: gap, whiteSpace: "nowrap", visibility: i.key === DRAFT ? "hidden" : "inherit" }}>
        <Key label={live && isPlaying ? t("Pause") : t("Play")} size={main} solid disabled={!count} onClick={onPlay} style={{ borderRadius: "50%", background: c.ink, color: c.ink === "#fff" ? "#000" : "#fff" }}>{live && isPlaying ? <D.Pause size={icon + 2} /> : <D.Play size={icon + 2} />}</Key>
        <Key label={t("Shuffle")} size={key} disabled={!count} pressed={live && shuffled} onClick={onShuffle} style={plain}>
          <D.Shuffle size={icon} />
          {live && shuffled && <span aria-hidden="true" style={{ position: "absolute", left: "50%", bottom: key * 0.08, width: 5, height: 5, marginLeft: -2.5, borderRadius: "50%", background: T.violet }} />}
        </Key>
        <span style={{ fontSize: clamp(20 * s, 15, 26), minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", fontVariantNumeric: "tabular-nums" }}>{tn(count, "{n} song", "{n} songs")}{long > 0 && `, ${together(long)}`}</span>
        {onAdd && <Key label={t("Add songs")} size={key} onClick={onAdd} style={plain}><D.Plus size={icon} /></Key>}
        <Key label={t("More options for {name}", { name: i.name })} size={key} onClick={onMenu} style={plain}><D.More size={icon} /></Key>
      </div>
    </div>
  );
}

/** A list of any length: only the rows in view exist. With `onMove`, a row is
 *  dragged to another place by its handle. */
export function Rows({ T, box, count, row, label, draw, foot, onMove, onKeyDown }: {
  T: T; box: RefObject<HTMLDivElement | null>; count: number; row: number; label: string;
  draw: (i: number, grip: ReactNode) => ReactNode; foot?: ReactNode; onMove?: (from: number, to: number) => void; onKeyDown?: (e: React.KeyboardEvent) => void;
}) {
  const [top, setTop] = useState(0), [tall, setTall] = useState(800);
  const [drag, setDrag] = useState<{ from: number; to: number; dy: number } | null>(null);
  const start = useRef({ y: 0, top: 0 });
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const read = () => setTall(el.clientHeight || 800);
    read(); setTop(el.scrollTop);
    const o = new ResizeObserver(read);
    o.observe(el);
    return () => o.disconnect();
  }, [box]);
  const a = Math.max(0, Math.floor(top / row) - 6), b = Math.min(count, Math.ceil((top + tall) / row) + 6);
  const follow = (y: number) => {
    const el = box.current;
    if (!el || !drag) return;
    const r = el.getBoundingClientRect();
    if (y < r.top + 40) el.scrollTop -= 14; else if (y > r.bottom - 40) el.scrollTop += 14;
    const dy = y - start.current.y + el.scrollTop - start.current.top;
    setDrag({ from: drag.from, dy, to: clamp(drag.from + Math.round(dy / row), 0, count - 1) });
  };
  const rows: ReactNode[] = [];
  const one = (i: number) => {
    const held = drag?.from === i;
    const shift = !drag || held ? 0 : i > drag.from && i <= drag.to ? -row : i < drag.from && i >= drag.to ? row : 0;
    const grip = onMove && (
      <button type="button" className="splain" tabIndex={-1} title={t("Drag to another place")} aria-label={t("Drag to another place")} onClick={e => e.stopPropagation()} onDoubleClick={e => e.stopPropagation()}
        onPointerDown={e => { if (e.button !== 0) return; e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); start.current = { y: e.clientY, top: box.current?.scrollTop ?? 0 }; setDrag({ from: i, to: i, dy: 0 }); }}
        onPointerMove={e => { if (drag) follow(e.clientY); }}
        onPointerUp={() => { if (drag) { setDrag(null); if (drag.from !== drag.to) onMove(drag.from, drag.to); } }}
        onPointerCancel={() => setDrag(null)}
        style={{ width: 28, height: 34, display: "grid", placeItems: "center", color: T.textSub, cursor: drag ? "grabbing" : "grab", touchAction: "none" }}><D.Grip size={17} /></button>
    );
    rows.push(
      <div key={i} style={{ position: "absolute", left: 36, right: 12, top: i * row, height: row, transform: held ? `translateY(${drag.dy}px)` : shift ? `translateY(${shift}px)` : undefined, transition: drag && !held ? "transform .16s ease" : undefined, zIndex: held ? 2 : undefined, background: held ? T.bg : undefined }}>
        {draw(i, grip)}
      </div>,
    );
  };
  // The one that is held is there wherever it has been dragged to.
  if (drag && (drag.from < a || drag.from >= b)) one(drag.from);
  for (let i = a; i < b; i++) one(i);
  return (
    <div ref={box} className="scol" role="listbox" aria-label={label} tabIndex={-1} onKeyDown={onKeyDown}
      onScroll={e => { const y = Math.floor(e.currentTarget.scrollTop / row) * row; if (y !== top) setTop(y); }}
      style={{ flex: 1, minHeight: 0, marginLeft: -36, marginRight: -12, position: "relative", ["--bar" as string]: T.sliderBg }}>
      <div style={{ position: "relative", height: count * row }}>{rows}</div>
      <div style={{ paddingLeft: 36, paddingBottom: 26 }}>{foot}</div>
    </div>
  );
}

const ORDERS = [["newest", "Newest"], ["alphabetical", "A-Z"], ["artist", "Artist"], ["favorites", "Favorites"]] as const;
type Order = typeof ORDERS[number][0];

/** All songs, to put into the playlist beside it: a click puts one in, or takes
 *  it out again. */
function AddSongs({ T, row, library, inside, nameOf, artistOf, onPut, onDone }: {
  T: T; row: number; library: Song[]; inside: string[]; nameOf: (s: Song) => string; artistOf: (s: Song) => string;
  onPut: (ids: string[], inside: boolean) => void; onDone: () => void;
}) {
  const [q, setQ] = useState("");
  const [order, setOrder] = useState<Order>("newest");
  const [menu, setMenu] = useState<Spot | null>(null);
  const [at, setAt] = useState(0);
  const box = useRef<HTMLDivElement | null>(null), field = useRef<HTMLInputElement | null>(null);
  const has = useMemo(() => new Set(inside), [inside]);
  const names = useRef({ nameOf, artistOf });
  useLayoutEffect(() => { names.current = { nameOf, artistOf }; });
  const found = useMemo(() => {
    const { nameOf: n, artistOf: a } = names.current, x = q.trim();
    const hits = x ? library.filter(s => hasWords(`${n(s)} ${a(s)} ${s.title}`, x)) : library.slice();
    return hits.sort((l, r) => order === "alphabetical" ? n(l).localeCompare(n(r)) : order === "artist" ? a(l).localeCompare(a(r)) || n(l).localeCompare(n(r)) : (r.dateAdded || 0) - (l.dateAdded || 0));
  }, [library, q, order]);
  useLayoutEffect(() => { setAt(0); if (box.current) box.current.scrollTop = 0; }, [q, order]);
  const missing = q.trim() ? found.filter(s => !has.has(s.id)) : [];
  const flip = (s: Song) => onPut([s.id], !has.has(s.id));
  const show = (i: number) => {
    const el = box.current;
    if (!el) return;
    if (i * row < el.scrollTop + 12) el.scrollTop = i * row - 12; else if ((i + 1) * row > el.scrollTop + el.clientHeight - 32) el.scrollTop = (i + 1) * row - el.clientHeight + 32;
  };
  return (
    <>
      <div style={{ display: "flex", alignItems: "center", gap: 10, height: 54, flexShrink: 0, borderBottom: `1.5px solid ${T.text}`, fontSize: 19 }}>
        <span style={{ display: "flex", color: T.textSub }}><D.Search size={19} /></span>
        <input ref={field} autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder={t("Song or artist")} aria-label={t("Search songs or artists…")} spellCheck={false}
          onKeyDown={e => {
            if (e.key === "Escape") { if (q) setQ(""); else onDone(); }
            else if (e.key === "ArrowDown" || e.key === "ArrowUp") { const to = clamp(at + (e.key === "ArrowDown" ? 1 : -1), 0, found.length - 1); setAt(to); show(to); }
            else if (e.key === "Enter") { if (found[at]) flip(found[at]); }
            else { e.stopPropagation(); return; }
            e.preventDefault(); e.stopPropagation();
          }}
          style={{ flex: 1, minWidth: 0, height: 44, border: 0, outline: "none", background: "transparent", color: T.text, font: "inherit", padding: 0 }} />
        <button type="button" className="slink" onClick={onDone} style={{ height: 40, padding: "0 0 0 8px", color: T.text, fontSize: 17, fontWeight: 500 }}>{t("Done")}</button>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, height: 42, flexShrink: 0, fontSize: 16, color: T.textSub }}>
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>{t("Click a song to put it in")}</span>
        {missing.length > 1
          ? <button type="button" className="slink" onClick={() => onPut(missing.map(s => s.id), true)} style={{ marginLeft: "auto", height: 40, padding: 0, color: T.text, fontWeight: 500, fontSize: 16 }}>{t("Add {n}", { n: missing.length })}</button>
          : <button type="button" className="slink" onClick={() => setMenu(menuSpot())} style={{ marginLeft: "auto", height: 40, padding: 0, color: T.text, fontSize: 16, display: "flex", alignItems: "center", gap: 4 }}>{t(ORDERS.find(o => o[0] === order)![1])}<D.Down size={15} /></button>}
      </div>
      {found.length === 0 ? <div style={{ paddingTop: 8, fontSize: 19, color: T.textSub }}>{t("No songs found")}</div> : (
        <Rows T={T} box={box} count={found.length} row={row} label={t("Add songs")} draw={i => {
          const s = found[i], isIn = has.has(s.id);
          return (
            <button type="button" tabIndex={-1} className={`splain srow${i === at ? " is-focus" : ""}`} role="option" aria-selected={isIn} aria-label={`${nameOf(s)}, ${artistOf(s)}`} onClick={() => { setAt(i); flip(s); field.current?.focus(); }}
              style={{ display: "flex", alignItems: "center", gap: 14, width: "100%", height: row, position: "relative" }}>
              <span style={{ position: "absolute", left: -28, width: 20, display: "grid", placeItems: "center", color: isIn ? T.text : T.textSub, opacity: isIn || i === at ? 1 : 0.55 }}>{isIn ? <D.Check size={18} /> : <D.Plus size={17} />}</span>
              <span style={{ flex: 1, minWidth: 0, height: row, lineHeight: `${row}px`, display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: 14, whiteSpace: "nowrap", overflow: "hidden", color: isIn ? T.textSub : T.text }}>
                <span style={{ maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", fontSize: clamp(row * 0.4, 17, 25), fontWeight: i === at ? 500 : 400 }}>{nameOf(s)}</span>
                <span style={{ flex: "1 1 5em", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", fontSize: clamp(row * 0.29, 14, 18), color: T.textSub }}>{artistOf(s)}</span>
              </span>
            </button>
          );
        }} />
      )}
      {menu && <PopMenu T={T} at={menu} width={190} label={t("Order")} onClose={() => { setMenu(null); field.current?.focus(); }} items={ORDERS.filter(o => o[0] !== "favorites").map(([id, label]) => ({ id, label: t(label), on: id === order, note: id === order ? <D.Check size={16} /> : undefined, onClick: () => setOrder(id) }))} />}
    </>
  );
}
