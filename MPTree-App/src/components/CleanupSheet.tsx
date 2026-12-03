import { useEffect, useMemo, useState, type MutableRefObject, type ReactNode } from "react";
import { FullPage } from "./FullPage";
import { makeSH, type T } from "../themes";
import type { Song, SongMeta } from "../types";
import { t, tn } from "../i18n";
import { AlbumArt } from "./AlbumArt";
import { sfx } from "../sfx";
import type { Suspect, Twins, SameName } from "../cleanup";

// ─── CLEAN UP (Pro) ──────────────────────────────────────────────────────────
// Android already leaves ringtones, alarms and notification sounds out of the
// scan (MusicScanner only asks for IS_MUSIC), but plenty of other audio is
// filed as music: WhatsApp voice notes, recordings, clips. This finds songs
// that are in the library more than once, voice messages, and things the
// person should look at themselves (short clips, songs that share a name).
//
// Redone twice on 3 Dec for Caelan ("messy", then "cleaner and more
// understandable"): one page. On top how many go and what the library is
// after; then three sections that fold open, each saying in one sentence what
// happens. Every song has its cover and a Keep | Remove switch, so what
// happens to it is written on it. The sure ones (extra copies, voice messages)
// start on Remove, the rest on Keep. Nothing is deleted: it goes to the bin,
// with Undo in the toast. A copy's names, cover, likes and playlists go to the
// copy that stays.

type CleanupSheetProps = {
  suspects: Suspect[];
  twins: Twins[];
  sameName: SameName[];
  meta: Record<string, SongMeta>;
  /** How many songs the library has now, for "now and after". */
  songCount: number;
  /** `ids` to the bin; each copy in `folds` first gives what it has to the
   *  song it is a copy of. */
  onBin: (ids: string[], folds: { copy: string; keep: string }[]) => void;
  /** Plays one of them, with the list as the queue, to hear what it is. */
  onPlay: (song: Song, list: Song[]) => void;
  onTogglePlay: () => void;
  currentSongId: string | null;
  isPlaying: boolean;
  onClose: () => void;
  /** Android's back: a step back to the first page, true when it took it. */
  backRef?: MutableRefObject<(() => boolean) | null>;
  T: T;
};

type Section = "twice" | "voice" | "check";

const fmt = (ms?: number) => {
  if (!ms) return "";
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

const RESTORED = /\/MPTree(_Backup_|\/MPTree_Backup_)/i;

export function CleanupSheet({ suspects, twins, sameName, meta, songCount, onBin, onPlay, onTogglePlay, currentSongId, isPlaying, onClose, backRef, T }: CleanupSheetProps) {
  const sh = makeSH(T);
  // Which section is folded open; one at a time.
  const [open, setOpen] = useState<Section | null>(null);
  useEffect(() => {
    if (!backRef) return;
    backRef.current = () => { if (!open) return false; setOpen(null); return true; };
    return () => { backRef.current = null; };
  }, [backRef, open]);

  const voice = useMemo(() => suspects.filter(x => x.why !== "short"), [suspects]);
  const short = useMemo(() => suspects.filter(x => x.why === "short").map(x => x.song), [suspects]);

  // Which songs stay, per group of copies. At least one always stays.
  const [kept, setKept] = useState<Record<string, string[]>>(
    () => Object.fromEntries(twins.map(g => [g.keep.id, [g.keep.id]])));
  // Voice messages the person wants to keep (they start as Remove).
  const [voiceKept, setVoiceKept] = useState<Set<string>>(() => new Set());
  // Things to check that the person wants gone (they start as Keep).
  const [checkGone, setCheckGone] = useState<Set<string>>(() => new Set());

  const flip = (set: Set<string>, id: string) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  };

  // A song that is a copy in a group only shows under "Here twice"; in "Same
  // name" only the one that stays of each group is shown.
  const twinIds = useMemo(() => new Set(twins.flatMap(g => [g.keep.id, ...g.copies.map(c => c.id)])), [twins]);
  const checkNames = useMemo(() => sameName
    .map(g => ({ name: g.name, songs: g.songs.filter(s => !twinIds.has(s.id) || twins.some(tw => (kept[tw.keep.id] || []).includes(s.id))) }))
    .filter(g => g.songs.length > 1), [sameName, twinIds, twins, kept]);

  const twiceGone = useMemo(() => twins.flatMap(g => [g.keep, ...g.copies].filter(s => !(kept[g.keep.id] || []).includes(s.id))), [twins, kept]);
  const voiceGone = useMemo(() => voice.filter(x => !voiceKept.has(x.song.id)).map(x => x.song), [voice, voiceKept]);
  const checkAll = useMemo(() => {
    const seen = new Set<string>();
    return [...short, ...checkNames.flatMap(g => g.songs)].filter(s => !seen.has(s.id) && !!seen.add(s.id));
  }, [short, checkNames]);
  const checkGoneSongs = checkAll.filter(s => checkGone.has(s.id));

  const goneIds = useMemo(() => {
    const ids = new Set<string>();
    for (const s of [...twiceGone, ...voiceGone, ...checkGoneSongs]) ids.add(s.id);
    return [...ids];
  }, [twiceGone, voiceGone, checkGoneSongs]);

  const twiceExtra = twins.reduce((n, g) => n + g.copies.length, 0);
  const nothing = twins.length === 0 && voice.length === 0 && checkAll.length === 0;

  // Everything shown, once, as the queue for the play buttons.
  const queue = useMemo(() => {
    const seen = new Set<string>();
    const out: Song[] = [];
    for (const s of [...twins.flatMap(g => [g.keep, ...g.copies]), ...voice.map(x => x.song), ...checkAll]) {
      if (!seen.has(s.id)) { seen.add(s.id); out.push(s); }
    }
    return out;
  }, [twins, voice, checkAll]);

  const bin = () => {
    // A copy hands its names, cover, likes and playlists to one that stays.
    const folds: { copy: string; keep: string }[] = [];
    for (const g of twins) {
      const all = [g.keep, ...g.copies];
      const stays = kept[g.keep.id] || [];
      const home = all.find(s => stays.includes(s.id));
      if (!home) continue;
      for (const s of all) if (!stays.includes(s.id)) folds.push({ copy: s.id, keep: home.uri });
    }
    sfx.sweep();
    onBin(goneIds, folds);
  };

  const folderOf = (s: Song) => s.uri.split(/[\\/]/).slice(-2, -1)[0] || "";
  const where = (s: Song) => RESTORED.test(s.uri) ? t("from a backup") : folderOf(s) ? t("in {folder}", { folder: folderOf(s) }) : "";
  const nameOf = (s: Song) => meta[s.id]?.customName || s.title;
  const artistOf = (s: Song) => meta[s.id]?.customArtist || (s.artist && !/^<unknown>$/i.test(s.artist) ? s.artist : "");
  const reason: Record<Suspect["why"], string> = { messenger: t("Chat app"), recording: t("Recording"), short: t("Under a minute") };

  // ── Pieces ────────────────────────────────────────────────────────────────

  const playBtn = (song: Song) => {
    const current = song.id === currentSongId;
    return (
      <button
        onClick={e => { e.stopPropagation(); if (current) onTogglePlay(); else onPlay(song, queue); }}
        aria-label={current && isPlaying ? t("Pause") : t("Play")}
        style={{
          width: 34, height: 34, borderRadius: 17, flexShrink: 0, display: "grid", placeItems: "center",
          background: current ? T.accent : "transparent", color: current ? T.playBtnFg : T.textSub,
          border: "none", cursor: "pointer", padding: 0,
        }}
      >
        {current && isPlaying
          ? <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="4" width="5" height="16" rx="1"/><rect x="14" y="4" width="5" height="16" rx="1"/></svg>
          : <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>}
      </button>
    );
  };

  /** Keep | Remove, the one that holds filled. */
  const choice = (stays: boolean, onTap: () => void, name: string) => (
    <span role="radiogroup" aria-label={name} style={{ display: "flex", flexShrink: 0, borderRadius: 16, border: `1px solid ${T.border}`, padding: 2, background: T.bg }}>
      {[true, false].map(k => {
        const on = stays === k;
        return (
          <button key={String(k)} role="radio" aria-checked={on} onClick={e => { e.stopPropagation(); if (!on) onTap(); }}
            style={{
              height: 28, padding: "0 11px", borderRadius: 14, border: "none", fontFamily: "inherit", fontSize: 12.5, fontWeight: 800, cursor: "pointer",
              background: on ? (k ? T.text : T.dim) : "transparent", color: on ? (k ? T.bg : T.text) : T.muted,
            }}>
            {k ? t("Keep") : t("Remove")}
          </button>
        );
      })}
    </span>
  );

  /** One song: its cover, its name and where it is, a play button and the switch. */
  const row = (song: Song, stays: boolean, onTap: () => void, opts: { title: string; sub: string; last?: boolean }) => (
    <div key={song.id} style={{
      display: "flex", alignItems: "center", gap: 10, padding: "8px 0",
      borderBottom: opts.last ? "none" : `1px solid ${T.dim}`,
    }}>
      <span style={{ opacity: stays ? 1 : 0.45, flexShrink: 0, transition: "opacity 0.15s ease" }}>
        <AlbumArt title={opts.title} size={40} customPhoto={meta[song.id]?.customPhoto} songPath={song.uri} albumId={song.albumId} T={T} />
      </span>
      <span style={{ flex: 1, minWidth: 0, opacity: stays ? 1 : 0.55, transition: "opacity 0.15s ease" }}>
        <span style={{ display: "block", fontSize: 14, fontWeight: 600, color: T.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", textDecoration: stays ? "none" : "line-through" }}>
          {opts.title}
        </span>
        <span style={{ display: "block", fontSize: 12, color: T.muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginTop: 2 }}>
          {[opts.sub, fmt(song.duration)].filter(Boolean).join(" · ")}
        </span>
      </span>
      {playBtn(song)}
      {choice(stays, onTap, opts.title)}
    </div>
  );

  /** A section: a sentence of what happens, folded open on a tap. */
  const section = (key: Section, title: string, body: string, goes: number, content: ReactNode) => {
    const isOpen = open === key;
    return (
      <div key={key} style={{ border: `1px solid ${T.border}`, borderRadius: 16, background: T.surface, marginBottom: 10, overflow: "hidden" }}>
        <button onClick={() => setOpen(isOpen ? null : key)} aria-expanded={isOpen}
          style={{ display: "block", width: "100%", textAlign: "left", background: "transparent", border: "none", padding: "13px 14px", cursor: "pointer", fontFamily: "inherit" }}>
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ flex: 1, fontSize: 15, fontWeight: 800, color: T.text }}>{title}</span>
            <span style={{ fontSize: 12.5, fontWeight: 700, color: goes ? T.text : T.muted, whiteSpace: "nowrap" }}>
              {goes ? tn(goes, "{n} goes", "{n} go") : t("All stay")}
            </span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.muted} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"
              style={{ transform: isOpen ? "rotate(180deg)" : "none", transition: "transform 0.2s ease", flexShrink: 0 }}><path d="M6 9l6 6 6-6"/></svg>
          </span>
          <span style={{ display: "block", fontSize: 13, color: T.textSub, lineHeight: 1.45, marginTop: 3 }}>{body}</span>
        </button>
        {isOpen && <div style={{ padding: "0 14px 6px" }}>{content}</div>}
      </div>
    );
  };

  const subHead = (text: string) => (
    <div style={{ fontSize: 12, fontWeight: 800, color: T.muted, textTransform: "uppercase", letterSpacing: "0.06em", padding: "10px 0 2px" }}>{text}</div>
  );

  // ── The three sections ────────────────────────────────────────────────────

  const twiceBody = twins.map(g => {
    const all = [g.keep, ...g.copies];
    const stays = kept[g.keep.id] || [];
    const artist = artistOf(g.keep);
    const toggle = (s: Song) => setKept(prev => {
      const cur = prev[g.keep.id] || [];
      // The last one that stays cannot go.
      if (cur.includes(s.id)) return cur.length === 1 ? prev : { ...prev, [g.keep.id]: cur.filter(x => x !== s.id) };
      return { ...prev, [g.keep.id]: [...cur, s.id] };
    });
    return (
      <div key={g.keep.id} style={{ paddingTop: 6 }}>
        {subHead([nameOf(g.keep), artist].filter(Boolean).join(" · "))}
        {all.map((s, i) => row(s, stays.includes(s.id), () => toggle(s), { title: t("Copy {n}", { n: i + 1 }), sub: where(s), last: i === all.length - 1 }))}
      </div>
    );
  });

  const voiceBody = voice.map(({ song, why }, i) => row(song, voiceKept.has(song.id), () => setVoiceKept(prev => flip(prev, song.id)),
    { title: nameOf(song), sub: [reason[why], folderOf(song)].filter(Boolean).join(" · "), last: i === voice.length - 1 }));

  const checkBody = <>
    {short.length > 0 && <>
      {subHead(t("Short clips"))}
      {short.map((s, i) => row(s, !checkGone.has(s.id), () => setCheckGone(prev => flip(prev, s.id)),
        { title: nameOf(s), sub: [artistOf(s), folderOf(s)].filter(Boolean).join(" · "), last: i === short.length - 1 }))}
    </>}
    {checkNames.map(g => (
      <div key={g.name + g.songs[0].id}>
        {subHead(t("Same name, not the same song"))}
        {g.songs.map((s, i) => row(s, !checkGone.has(s.id), () => setCheckGone(prev => flip(prev, s.id)),
          { title: nameOf(s), sub: [artistOf(s), where(s)].filter(Boolean).join(" · "), last: i === g.songs.length - 1 }))}
      </div>
    ))}
  </>;

  return (
    <FullPage title={t("Clean up")} onBack={open ? () => setOpen(null) : onClose} T={T} z={420} scroll={false}>
      {nothing ? (
        <div style={{ padding: "30px 28px", textAlign: "center", color: T.textSub, fontSize: 14, lineHeight: 1.6 }}>
          {t("Nothing to clean up. Every song is here once, and everything looks like a song.")}
        </div>
      ) : (
        <>
          <div style={{ flex: 1, overflowY: "auto", padding: "4px 16px 16px" }}>
            <div style={{ padding: "4px 2px 16px" }}>
              <div style={{ fontSize: 28, fontWeight: 900, letterSpacing: "-0.02em", color: T.text, lineHeight: 1.1 }}>
                {goneIds.length ? tn(goneIds.length, "{n} to clean up", "{n} to clean up") : t("Nothing chosen")}
              </div>
              <div style={{ fontSize: 14, color: T.textSub, marginTop: 6 }}>
                {t("Now {n} songs. After: {m}.", { n: songCount, m: Math.max(0, songCount - goneIds.length) })}
              </div>
            </div>
            {twins.length > 0 && section("twice", tn(twiceExtra, "{n} song is here twice", "{n} songs are here twice"),
              t("You keep one of each. Its likes and playlists stay."), twiceGone.length, twiceBody)}
            {voice.length > 0 && section("voice", tn(voice.length, "{n} voice message", "{n} voice messages"),
              t("From chat apps and recordings. Not music, so they go."), voiceGone.length, voiceBody)}
            {checkAll.length > 0 && section("check", tn(checkAll.length, "{n} to check yourself", "{n} to check yourself"),
              t("These may be music, so they stay unless you say Remove."), checkGoneSongs.length, checkBody)}
          </div>

          <div style={{ padding: "12px 20px 28px", flexShrink: 0, borderTop: `1px solid ${T.dim}` }}>
            <button onClick={bin} disabled={goneIds.length === 0} style={{ ...sh.saveBtn, opacity: goneIds.length === 0 ? 0.5 : 1 }}>
              {goneIds.length ? t("Clean up {n}", { n: goneIds.length }) : t("Nothing chosen")}
            </button>
            <div style={{ fontSize: 12, color: T.muted, textAlign: "center", marginTop: 8 }}>
              {t("Changed your mind? Undo, or get them back from the bin.")}
            </div>
          </div>
        </>
      )}
    </FullPage>
  );
}
