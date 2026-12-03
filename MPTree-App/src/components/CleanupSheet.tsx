import { useEffect, useMemo, useState, type MutableRefObject, type ReactNode } from "react";
import { FullPage } from "./FullPage";
import { makeSH, type T } from "../themes";
import type { Song, SongMeta } from "../types";
import { t, tn } from "../i18n";
import type { Suspect, Twins, SameName } from "../cleanup";

// ─── CLEAN UP (Pro) ──────────────────────────────────────────────────────────
// Android already leaves ringtones, alarms and notification sounds out of the
// scan (MusicScanner only asks for IS_MUSIC), but plenty of other audio is
// filed as music: WhatsApp voice notes, recordings, clips. This finds songs
// that are in the library more than once, voice messages, and things the
// person should look at themselves (short clips, songs that share a name).
//
// Redone 3 Dec on Caelan's word that the old list was messy: one page first
// that says in plain words what was found and what will happen, then one page
// per kind. Every row says Keep or Remove; a filled circle means it stays.
// The sure ones (extra copies, voice messages) start as Remove, the rest as
// Keep. Nothing is deleted: it goes to the bin, with Undo in the toast. A
// copy's names, cover, likes and playlists go to the copy that stays.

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

type View = "home" | "twice" | "voice" | "check";

const fmt = (ms?: number) => {
  if (!ms) return "";
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

const RESTORED = /\/MPTree(_Backup_|\/MPTree_Backup_)/i;

export function CleanupSheet({ suspects, twins, sameName, meta, songCount, onBin, onPlay, onTogglePlay, currentSongId, isPlaying, onClose, backRef, T }: CleanupSheetProps) {
  const sh = makeSH(T);
  const [view, setView] = useState<View>("home");
  useEffect(() => {
    if (!backRef) return;
    backRef.current = () => { if (view === "home") return false; setView("home"); return true; };
    return () => { backRef.current = null; };
  }, [backRef, view]);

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

  /** A filled circle with a check: this one stays. An empty one: it goes. */
  const mark = (stays: boolean) => (
    <span aria-hidden="true" style={{
      width: 22, height: 22, borderRadius: 11, flexShrink: 0, display: "grid", placeItems: "center",
      background: stays ? T.text : "transparent", border: `2px solid ${stays ? T.text : T.muted}`, boxSizing: "border-box",
    }}>
      {stays && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={T.bg} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>}
    </span>
  );

  /** One song: the circle, what happens to it, and where it is. */
  const row = (song: Song, stays: boolean, onTap: () => void, opts: { title?: string; sub: string; last?: boolean }) => (
    <div
      key={song.id}
      role="checkbox"
      aria-checked={stays}
      onClick={onTap}
      style={{
        display: "flex", alignItems: "center", gap: 12, padding: "9px 0", cursor: "pointer",
        borderBottom: opts.last ? "none" : `1px solid ${T.dim}`,
      }}
    >
      {mark(stays)}
      <span style={{ flex: 1, minWidth: 0 }}>
        {opts.title && (
          <span style={{ display: "block", fontSize: 14.5, color: stays ? T.text : T.textSub, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {opts.title}
          </span>
        )}
        <span style={{ display: "block", fontSize: opts.title ? 12.5 : 14, color: opts.title ? T.muted : stays ? T.text : T.textSub, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginTop: opts.title ? 2 : 0 }}>
          <b style={{ fontWeight: 700, color: stays ? T.text : T.textSub }}>{stays ? t("Keep") : t("Remove")}</b>
          {opts.sub ? ` · ${opts.sub}` : ""}
        </span>
      </span>
      <span style={{ fontSize: 12, color: T.muted, flexShrink: 0 }}>{fmt(song.duration)}</span>
      {playBtn(song)}
    </div>
  );

  const card = (children: ReactNode, key?: string, dashed = false) => (
    <div key={key} style={{
      border: `1px ${dashed ? "dashed" : "solid"} ${T.border}`, borderRadius: 16, padding: "12px 14px", marginBottom: 10, background: T.surface,
    }}>{children}</div>
  );

  const intro = (text: string) => (
    <div style={{ fontSize: 13, color: T.textSub, lineHeight: 1.5, padding: "4px 2px 14px" }}>{text}</div>
  );

  const sectionHead = (text: string) => (
    <div style={{ fontSize: 13, fontWeight: 800, color: T.text, padding: "10px 2px 8px" }}>{text}</div>
  );

  // ── Home: what was found, in plain words ──────────────────────────────────

  const homeCard = (key: View, title: string, body: string, goes: number, dashed = false) => card(
    <button
      onClick={() => setView(key)}
      style={{ display: "block", width: "100%", textAlign: "left", background: "transparent", border: "none", padding: 0, cursor: "pointer", fontFamily: "inherit" }}
    >
      <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ flex: 1, fontSize: 15, fontWeight: 800, color: T.text }}>{title}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.muted} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6"/></svg>
      </span>
      <span style={{ display: "block", fontSize: 13, color: T.textSub, lineHeight: 1.45, marginTop: 3 }}>{body}</span>
      <span style={{ display: "block", fontSize: 12.5, fontWeight: 700, color: goes ? T.text : T.muted, marginTop: 8 }}>
        {goes ? tn(goes, "{n} goes to the bin", "{n} go to the bin") : t("Nothing goes")}
      </span>
    </button>, key, dashed);

  const home = (
    <>
      <div style={{ fontSize: 14, color: T.textSub, padding: "2px 2px 14px" }}>
        {t("Now {n} songs. After: {m}.", { n: songCount, m: Math.max(0, songCount - goneIds.length) })}
      </div>
      {twins.length > 0 && homeCard("twice",
        tn(twiceExtra, "{n} song is here twice", "{n} songs are here twice"),
        t("You keep one of each. Its likes and playlists stay."),
        twiceGone.length)}
      {voice.length > 0 && homeCard("voice",
        tn(voice.length, "{n} voice message", "{n} voice messages"),
        t("From chat apps and recordings. Not music."),
        voiceGone.length)}
      {checkAll.length > 0 && homeCard("check",
        tn(checkAll.length, "{n} to check yourself", "{n} to check yourself"),
        t("These may be music. They stay unless you choose."),
        checkGoneSongs.length, true)}
    </>
  );

  // ── Here twice: one card per song ─────────────────────────────────────────

  const twicePage = (
    <>
      {intro(t("The ones with a filled circle stay. Tap to change."))}
      {twins.map(g => {
        const all = [g.keep, ...g.copies];
        const stays = kept[g.keep.id] || [];
        const artist = artistOf(g.keep);
        return card(<>
          <div style={{ fontSize: 15, fontWeight: 800, color: T.text, paddingBottom: 4, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {nameOf(g.keep)}{artist && <span style={{ fontWeight: 400, color: T.textSub }}> · {artist}</span>}
          </div>
          {all.map((s, i) => row(s, stays.includes(s.id), () => setKept(prev => {
            const cur = prev[g.keep.id] || [];
            if (cur.includes(s.id)) {
              // The last one that stays cannot go: then tapping it does nothing.
              if (cur.length === 1) return prev;
              return { ...prev, [g.keep.id]: cur.filter(x => x !== s.id) };
            }
            return { ...prev, [g.keep.id]: [...cur, s.id] };
          }), { sub: where(s), last: i === all.length - 1 }))}
        </>, g.keep.id);
      })}
    </>
  );

  // ── Voice messages: start as Remove ───────────────────────────────────────

  const voicePage = (
    <>
      {intro(t("These go to the bin. Tap one to keep it."))}
      {card(voice.map(({ song, why }, i) => row(song, voiceKept.has(song.id), () => setVoiceKept(prev => flip(prev, song.id)),
        { title: nameOf(song), sub: [reason[why], folderOf(song)].filter(Boolean).join(" · "), last: i === voice.length - 1 })))}
    </>
  );

  // ── Check yourself: start as Keep ─────────────────────────────────────────

  const checkPage = (
    <>
      {intro(t("These may be music, so they stay. Tap one to remove it."))}
      {short.length > 0 && <>
        {sectionHead(t("Short clips"))}
        {card(short.map((s, i) => row(s, !checkGone.has(s.id), () => setCheckGone(prev => flip(prev, s.id)),
          { title: nameOf(s), sub: [artistOf(s), folderOf(s)].filter(Boolean).join(" · "), last: i === short.length - 1 })))}
      </>}
      {checkNames.length > 0 && <>
        {sectionHead(t("Same name, not the same song"))}
        {checkNames.map(g => card(g.songs.map((s, i) => row(s, !checkGone.has(s.id), () => setCheckGone(prev => flip(prev, s.id)),
          { title: nameOf(s), sub: [artistOf(s), where(s)].filter(Boolean).join(" · "), last: i === g.songs.length - 1 })), g.name + g.songs[0].id))}
      </>}
    </>
  );

  const titles: Record<View, string> = {
    home: t("Clean up"),
    twice: t("Here twice"),
    voice: t("Voice messages"),
    check: t("Check yourself"),
  };

  return (
    <FullPage title={titles[view]} onBack={view === "home" ? onClose : () => setView("home")} T={T} z={420} scroll={false}>
      {nothing ? (
        <div style={{ padding: "30px 28px", textAlign: "center", color: T.textSub, fontSize: 14, lineHeight: 1.6 }}>
          {t("Nothing to clean up. Every song is here once, and everything looks like a song.")}
        </div>
      ) : (
        <>
          <div key={view} style={{ flex: 1, overflowY: "auto", padding: "8px 16px 16px" }}>
            {view === "home" ? home : view === "twice" ? twicePage : view === "voice" ? voicePage : checkPage}
          </div>

          <div style={{ padding: "12px 20px 28px", flexShrink: 0, borderTop: `1px solid ${T.dim}` }}>
            {view === "home" ? (
              <>
                <button
                  onClick={bin}
                  disabled={goneIds.length === 0}
                  style={{ ...sh.saveBtn, opacity: goneIds.length === 0 ? 0.5 : 1 }}
                >
                  {goneIds.length ? t("Clean up {n}", { n: goneIds.length }) : t("Nothing chosen")}
                </button>
                <div style={{ fontSize: 12, color: T.muted, textAlign: "center", marginTop: 8 }}>
                  {t("Changed your mind? Undo, or get them back from the bin.")}
                </div>
              </>
            ) : (
              <button onClick={() => setView("home")} style={{ ...sh.saveBtn }}>{t("Done")}</button>
            )}
          </div>
        </>
      )}
    </FullPage>
  );
}
