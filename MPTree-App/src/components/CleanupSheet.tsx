import { useMemo, useState } from "react";
import { FullPage } from "./FullPage";
import { makeSH, type T } from "../themes";
import type { Song, SongMeta } from "../types";
import { t, tn } from "../i18n";
import { IC } from "./Icons";
import type { Suspect, Twins, SameName } from "../cleanup";

// ─── CLEAN UP (Pro) ──────────────────────────────────────────────────────────
// Android already leaves ringtones, alarms and notification sounds out of the
// scan (MusicScanner only asks for IS_MUSIC), but plenty of other audio is
// filed as music: WhatsApp voice notes, recordings, clips. This finds what is
// probably not a song, every song that is in the library more than once, and
// songs that share a name (Caelan, 3 Dec), and lets the person decide, one
// tick at a time. Nothing is deleted: it goes to the bin, where it can be put
// back. A copy's names, cover, likes and playlists go to the copy that stays.

type CleanupSheetProps = {
  suspects: Suspect[];
  twins: Twins[];
  sameName: SameName[];
  meta: Record<string, SongMeta>;
  /** `ids` to the bin; each copy in `folds` first gives what it has to the
   *  song it is a copy of. */
  onBin: (ids: string[], folds: { copy: string; keep: string }[]) => void;
  /** Plays one of them, with the list as the queue, to hear what it is. */
  onPlay: (song: Song, list: Song[]) => void;
  onTogglePlay: () => void;
  currentSongId: string | null;
  isPlaying: boolean;
  onClose: () => void;
  T: T;
};

const fmt = (ms?: number) => {
  if (!ms) return "";
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export function CleanupSheet({ suspects, twins, sameName, meta, onBin, onPlay, onTogglePlay, currentSongId, isPlaying, onClose, T }: CleanupSheetProps) {
  const sh = makeSH(T);
  // What starts ticked: the not-songs and the extra copies. Songs that only
  // share a name may be two different songs, so those wait for a tick.
  const offered = useMemo(() => [
    ...suspects.map(x => x.song.id),
    ...twins.flatMap(g => g.copies.map(c => c.id)),
  ], [suspects, twins]);
  const [picked, setPicked] = useState<Set<string>>(() => new Set(offered));
  const keepOf = useMemo(() => new Map(twins.flatMap(g => g.copies.map(c => [c.id, g.keep] as const))), [twins]);

  const reason = useMemo(() => ({
    messenger: t("Chat app"),
    recording: t("Recording"),
    short: t("Under a minute"),
  }), []);

  const toggle = (id: string) => setPicked(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const queue = useMemo(() => {
    const seen = new Set<string>();
    const out: Song[] = [];
    for (const s of [...suspects.map(x => x.song), ...twins.flatMap(g => [g.keep, ...g.copies]), ...sameName.flatMap(g => g.songs)]) {
      if (!seen.has(s.id)) { seen.add(s.id); out.push(s); }
    }
    return out;
  }, [suspects, twins, sameName]);
  const nothing = queue.length === 0;

  const bin = () => {
    const ids = [...picked];
    // A copy hands its names, cover, likes and playlists to the one that stays.
    const folds = ids.filter(id => keepOf.has(id)).map(id => ({ copy: id, keep: keepOf.get(id)!.uri }));
    onBin(ids, folds);
  };

  const head = (title: string, sub: string, ids: string[]) => {
    const all = ids.length > 0 && ids.every(id => picked.has(id));
    return (
      <div style={{ padding: "18px 20px 8px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
          <span style={{ fontSize: 15, fontWeight: 800, color: T.text }}>{title}</span>
          {ids.length > 0 && (
            <button
              onClick={() => setPicked(prev => {
                const next = new Set(prev);
                for (const id of ids) { if (all) next.delete(id); else next.add(id); }
                return next;
              })}
              style={{ background: "transparent", border: "none", color: T.text, fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", padding: 4, flexShrink: 0 }}
            >
              {all ? t("Untick all") : t("Tick all")}
            </button>
          )}
        </div>
        <div style={{ fontSize: 12.5, color: T.textSub, lineHeight: 1.5, marginTop: 2 }}>{sub}</div>
      </div>
    );
  };

  const row = (song: Song, line: string, opts: { stays?: boolean } = {}) => {
    const on = picked.has(song.id);
    const m = meta[song.id] || {};
    const current = song.id === currentSongId;
    return (
      <div
        key={song.id}
        role={opts.stays ? undefined : "checkbox"}
        aria-checked={opts.stays ? undefined : on}
        onClick={opts.stays ? undefined : () => toggle(song.id)}
        style={{
          display: "flex", alignItems: "center", gap: 12, width: "100%", textAlign: "left",
          padding: "11px 20px", background: "transparent", border: "none",
          borderBottom: `1px solid ${T.dim}`, cursor: opts.stays ? "default" : "pointer", fontFamily: "inherit",
        }}
      >
        {opts.stays ? (
          <span style={{ width: 22, flexShrink: 0, fontSize: 10, fontWeight: 800, color: T.muted, textAlign: "center", letterSpacing: "0.04em" }}>{t("KEEP")}</span>
        ) : (
          <span style={{
            width: 22, height: 22, borderRadius: 6, flexShrink: 0, display: "grid", placeItems: "center",
            // Violet is the selection colour, and this is a selection.
            background: on ? T.violet : "transparent",
            border: `2px solid ${on ? T.violet : T.muted}`,
          }}>
            {on && IC.Check("#fff")}
          </span>
        )}
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontSize: 14.5, color: T.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {m.customName || song.title}
          </span>
          <span style={{ display: "block", fontSize: 12, color: T.muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginTop: 2 }}>
            {line}
          </span>
        </span>
        <span style={{ fontSize: 12, color: T.muted, flexShrink: 0 }}>{fmt(song.duration)}</span>
        {/* Hear it before deciding. The list itself is the queue, so next
            goes to the next one here, not into the library. */}
        <button
          onClick={e => {
            e.stopPropagation();
            if (current) onTogglePlay();
            else onPlay(song, queue);
          }}
          aria-label={current && isPlaying ? t("Pause") : t("Play")}
          style={{
            width: 34, height: 34, borderRadius: 17, flexShrink: 0, display: "grid", placeItems: "center",
            background: current ? T.accent : T.dim, color: current ? T.playBtnFg : T.text,
            border: "none", cursor: "pointer", padding: 0,
          }}
        >
          {current && isPlaying
            ? <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="4" width="5" height="16" rx="1"/><rect x="14" y="4" width="5" height="16" rx="1"/></svg>
            : <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>}
        </button>
      </div>
    );
  };

  const folderOf = (s: Song) => s.uri.split(/[\\/]/).slice(-2, -1)[0] || "";
  const artistOf = (s: Song) => meta[s.id]?.customArtist || (s.artist && !/^<unknown>$/i.test(s.artist) ? s.artist : "");
  const where = (s: Song) => [artistOf(s), folderOf(s)].filter(Boolean).join(" · ");

  return (
    <FullPage title={t("Clean up")} onBack={onClose} T={T} z={420} scroll={false}>
      {nothing ? (
        <div style={{ padding: "30px 28px", textAlign: "center", color: T.textSub, fontSize: 14, lineHeight: 1.6 }}>
          {t("Nothing to clean up. Every song is here once, and everything looks like a song.")}
        </div>
      ) : (
        <>
          <div style={{ flex: 1, overflowY: "auto" }}>
            {suspects.length > 0 && (
              <>
                {head(t("Not songs"), t("Voice notes, recordings and clips under a minute. Untick anything you want to keep."), suspects.map(x => x.song.id))}
                <div style={{ borderTop: `1px solid ${T.dim}` }}>
                  {suspects.map(({ song, why }) => row(song, [reason[why], folderOf(song)].filter(Boolean).join(" · ")))}
                </div>
              </>
            )}
            {twins.length > 0 && (
              <>
                {head(t("Duplicates"), t("The same song more than once. One stays, with every name, cover and playlist of the others."), twins.flatMap(g => g.copies.map(c => c.id)))}
                {twins.map(g => (
                  <div key={g.keep.id} style={{ borderTop: `1px solid ${T.dim}`, marginBottom: 6 }}>
                    {row(g.keep, where(g.keep), { stays: true })}
                    {g.copies.map(c => row(c, where(c)))}
                  </div>
                ))}
              </>
            )}
            {sameName.length > 0 && (
              <>
                {head(t("Same name"), t("Songs with one name that are not quite the same: another length or artist. Tick only what you do not need."), [])}
                {sameName.map(g => (
                  <div key={g.name + g.songs[0].id} style={{ borderTop: `1px solid ${T.dim}`, marginBottom: 6 }}>
                    {g.songs.map(s => row(s, where(s)))}
                  </div>
                ))}
              </>
            )}
          </div>

          <div style={{ padding: "12px 20px 28px", flexShrink: 0, borderTop: `1px solid ${T.dim}` }}>
            <button
              onClick={bin}
              disabled={picked.size === 0}
              style={{ ...sh.saveBtn, opacity: picked.size === 0 ? 0.5 : 1 }}
            >
              {tn(picked.size, "Move {n} to bin", "Move {n} to bin")}
            </button>
            <div style={{ fontSize: 12, color: T.muted, textAlign: "center", marginTop: 8 }}>
              {t("Nothing is deleted. You can put them back from the bin.")}
            </div>
          </div>
        </>
      )}
    </FullPage>
  );
}
