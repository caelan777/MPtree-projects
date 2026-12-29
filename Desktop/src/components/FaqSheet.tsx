import { useState } from "react";
import { fs, fw, type T } from "../themes";
import { t } from "../i18n";
import { InfoSheet } from "./InfoSheet";
import { IC } from "./Icons";
import { isDesktop } from "../plugins";

// The questions people actually send, answered in the app so the answer is
// there without a connection. Keep every answer true to what the code does:
// each one names the real place in the app, and if that place moves, the
// answer moves with it.
const PHONE_FAQ: { q: string; a: string }[] = [
  {
    q: "Where does MPTree get my music from?",
    a: "From the music files already on your phone. It reads the list Android keeps of every audio file, so songs you downloaded, copied over or recorded into your music folder all show up. Nothing is streamed and nothing is uploaded.",
  },
  {
    q: "A song is missing. Why?",
    a: "Android only lists a file as music when it is marked as music. Voice notes, ringtones and some audio saved by chat apps are not. Try moving the file into your Music folder, then pull down on the song list to scan again.",
  },
  {
    q: "What is \"Removed songs\"?",
    a: "Removing a song hides it from MPTree and leaves the file alone. It waits in Settings > Removed songs, where you can put it back or, if you are sure, delete the file from your phone for good.",
  },
  {
    q: "How do I back up my playlists and likes?",
    a: "Settings > Export backup. It saves a folder in Downloads with your playlists, likes, names and photos. On a new phone, copy that folder over and use Settings > Restore backup.",
  },
  {
    q: "Does MPTree need the internet?",
    a: "Only for Discover. Everything else plays what is on your phone and works in flight mode. Discover needs a connection to find and download free music, and MPTree also looks up whether a newer version is out, which you can turn off in Settings.",
  },
  {
    q: "Can my music keep playing while I watch videos in another app?",
    a: "Yes. Settings > Audio > Play alongside other apps. With it on, another app making sound no longer pauses MPTree.",
  },
  {
    q: "Something is wrong, or I have an idea.",
    a: "Settings > Send feedback opens an email to the person who makes MPTree. It already says which version and phone you have, so you only need to say what happened.",
  },
];

// The same questions, answered for Windows: where the music comes from is a
// folder, a removed file goes to the Recycle Bin, and nothing pauses MPTree
// when another program makes sound, so that question is not asked.
const WINDOWS_FAQ: { q: string; a: string }[] = [
  {
    q: "Where does MPTree get my music from?",
    a: "From the music files already on this computer. It looks through your own folders (Music, Downloads, Desktop, Documents), or through the one folder you pick in Settings > Music folder. Nothing is streamed and nothing is uploaded.",
  },
  {
    q: "A song is missing. Why?",
    a: "MPTree only looks in your own folders, or in the one folder picked in Settings > Music folder. A file that is only online in OneDrive is left out until it is on this computer, and so is a format Windows cannot play.",
  },
  {
    q: "What is the bin?",
    a: "Removing a song hides it from MPTree and leaves the file alone. It waits in the bin, where you can put it back or, if you are sure, send the file to the Recycle Bin. The bin is in the menu at the top. In a small window it is in Settings > Removed songs.",
  },
  {
    q: "How do I back up my playlists and likes?",
    a: "Settings > Backup & restore. The backup goes into an MPTree folder in your OneDrive, Google Drive or Dropbox, and a phone or another computer can put it back from there.",
  },
  {
    q: "Does MPTree need the internet?",
    a: "Only for Discover and for syncing with your other devices. Everything else plays what is on this computer and works without a connection.",
  },
  {
    q: "Something is wrong, or I have an idea.",
    a: "Settings > Send feedback opens an email to the person who makes MPTree. It already says which version you have, so you only need to say what happened.",
  },
];
const FAQ = isDesktop ? WINDOWS_FAQ : PHONE_FAQ;

export function FaqSheet({ onClose, T }: { onClose: () => void; T: T }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <InfoSheet page title={t("Questions")} onClose={onClose} T={T}>
      {FAQ.map((f, i) => {
        const isOpen = open === i;
        return (
          <div key={i} style={{ borderBottom: i < FAQ.length - 1 ? `1px solid ${T.border}` : "none" }}>
            <button
              onClick={() => setOpen(isOpen ? null : i)}
              aria-expanded={isOpen}
              style={{
                display: "flex", alignItems: "center", gap: 12, width: "100%", textAlign: "left",
                background: "transparent", border: "none", padding: "15px 2px", cursor: "pointer",
                color: T.text, fontSize: fs(15), fontWeight: fw(600), fontFamily: "inherit",
              }}
            >
              <span style={{ flex: 1 }}>{t(f.q)}</span>
              <span style={{ display: "flex", color: T.muted, transform: isOpen ? "rotate(180deg)" : "none", transition: "transform 0.2s" }}>
                <IC.Chevron />
              </span>
            </button>
            {isOpen && (
              <p style={{ margin: "0 2px 16px", color: T.textSub, fontSize: fs(14), lineHeight: 1.6, animation: "mpFadeIn 0.18s ease both" }}>
                {t(f.a)}
              </p>
            )}
          </div>
        );
      })}
    </InfoSheet>
  );
}
