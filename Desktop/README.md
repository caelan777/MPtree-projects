# MPTree for Windows

The Windows prototype: a Tauri window around a copy of the Android app's
interface. It scans the computer for music and plays it, with a layout made for
a window rather than a phone.

It is a copy on purpose (see the workspace `CLAUDE.md`): nothing here is shared
with `MPTree-App/`, and a change there does not arrive here by itself. It was
last brought level with Android 1.7.0 (commit `d570ebb` on `fixes-137`), so that
commit is the base for the next three-way merge of `MPTree-App/src` into `src`.

## How it is put together

| Part | Where | What it does |
|---|---|---|
| Interface | `src/` | The Android app's React code, copied, plus the wide layout |
| Wide layout | `src/desktop/Turntable.tsx` and the files next to it, and `wide` in `src/App.tsx` | The turntable: the record, the songs along it, Playing, the playlists as sleeves |
| Player | `src/desktop/AudioPlayerDesktop.ts` | An `<audio>` element in the window. Keeps the native contract: it advances tracks and says so through `stateChange` |
| Scanner | `src/desktop/MusicScannerDesktop.ts` | Asks Rust for the songs in a folder |
| Rust | `src-tauri/src/lib.rs` | Folder scan and tags (`lofty`), covers, sidecar lyrics, Recycle Bin, the small player's window |
| Account | `src-tauri/src/account.rs`, `sync.rs` | Google sign-in through the browser, the file work for sync, and Discover's downloads |
| Backup | `src/desktop/BackupDesktop.ts`, `src-tauri/src/backup.rs` | The phone's backup zip, made in Downloads and moved into an MPTree folder in OneDrive, Google Drive or Dropbox |

`src/plugins.ts` picks the Windows player and scanner when the page runs inside
Tauri. In a plain browser (`npm run dev`) it falls back to the demo library and
the silent player, which is how the interface is worked on without building Rust.

## The layouts

- **Wide** (window 900 px or wider, `isWide` in `src/themes.ts`): the turntable,
  see below.
- **Narrow**: the phone layout. Its lyrics are the ones of the wide window
  (`src/desktop/Words.tsx`).
- **The small player**: a sleeve with the record half out of it, always on top
  (`public/sleeve.html`, `src/desktop/small.ts` and the `sleeve_*` commands in
  `lib.rs`). It comes when MPTree is minimised, however that is done, and goes when
  MPTree is back. The button at the bottom right does the same. Settings,
  Appearance, "Small player" leaves only the button. Closed with its X, it stays
  away until MPTree is minimised again. There was a round button that floats on
  the screen before; Caelan took it out on 26 December 2026.
- **The title bar** is the app's own (`src/desktop/TitleBar.tsx`): Windows'
  is switched off in `tauri.conf.json`.
- **The window comes back as it was left**: place, size, filling the screen or not
  (`Place` in `lib.rs`, kept in `shortcut.json`). It is never larger than the screen.

## The turntable

Chosen on 25 December 2026 out of five designs. One large record is always
there: it lies at the left of the songs, comes to the middle in Playing and moves
aside for a page. Everything else is words: no boxes, no lines around things, one
size of title.

| File in `src/desktop/` | What it does |
|---|---|
| `deck.ts` | Every measure: where the record, the arm, the songs and the sleeves are in a window of any size. Pure numbers, tested over 132 sizes in `deck.test.ts` |
| `DeckStage.tsx`, `BigRecord.tsx`, `Tonearm.tsx`, `spin.ts` | The record that turns and the arm. The arm is where the song is |
| `SongCurve.tsx`, `SongCovers.tsx`, `DotRing.tsx` | The songs along the record, or as sleeves. Only the rows in view exist, so 12,000 songs scroll as easily as 20. The ring of dots is the scroll bar |
| `DeckPage.tsx`, `UpNext.tsx`, `Words.tsx`, `lrc.ts` | Playing: the whole record, what comes next, and the lyrics, which take the record's place |
| `CratePage.tsx`, `CrateIndex.tsx`, `Sleeve.tsx` | The playlists as a crate of sleeves |
| `TopMenu.tsx`, `FootLine.tsx`, `PickBar.tsx`, `PopMenu.tsx` | The menu, the line at the bottom, selecting songs, the menus |
| `turntable.css` | What inline styles cannot do: hover, keyframes |

- **Pages** (Settings, the bin, Pro and what Settings opens) stand beside the
  record. They share one frame: `pageFrame`, `pageColumn` and `pagePad` in
  `src/themes.ts`, `WideTop` in `src/components/FullPage.tsx`. A page under
  another page is hidden, so a page opened from a page has to be its sibling.
- **Questions and forms** are boxes in the middle (`ConfirmSheet.tsx`,
  `FormBox.tsx`). They hold the Tab key and close with Esc.
- **Keys**: `ShortcutsSheet.tsx` lists them all, `App.tsx`, `CratePage.tsx` and
  `UpNext.tsx` answer to them. Change them together.
- **Personalise** shows small copies of the app: it clones the page. In the wide
  parts, use `visibility: "inherit"` and never `"visible"`, or a hidden part shows
  up in the copy.
- **Reduce motion** in Windows stops the record and every slide.

## Run and build (inside `Desktop/`)

Needs Rust (`rustup`) and the Visual Studio C++ Build Tools. Cargo is not on the
PATH of Git Bash by default: `export PATH="$HOME/.cargo/bin:$PATH"`.

```bash
npm install
npm run dev          # interface only, in a browser, with the demo library
npm run app:dev      # the real window, with hot reload
npm run app:build    # the installer, in src-tauri/target/release/bundle/nsis/
```

This PC is short on memory: `export CARGO_BUILD_JOBS=4` before a Rust build.

## Releasing

For the Microsoft Store package, see [store/README.md](store/README.md). For the
installer on the website:

Bump the version in `package.json`, `src-tauri/tauri.conf.json` and
`src-tauri/Cargo.toml`, build, and upload the installer to a GitHub release
tagged `windows-v<version>` as `MPTree-Setup-<version>.exe`, **not** marked as
latest (the Android download button follows `/releases/latest`). Then update
the link in `Website/windows.html` and the `windows` block in
`Website/version.json`. The picture on the site comes from
`node Desktop/scripts/site-shot.mjs`.

While the shop is not open, the public build is made with the checkout link
empty: `VITE_CHECKOUT_URL="" npm run app:build` (an empty value in the shell
wins over `.env.local`). A build with the link and one without write the same
installer file, so copy the public one out of `bundle/nsis/` before building
the other.

## What is different from the phone, on purpose

- **No ads.** Windows keeps the free week where Android has a day for an ad. The
  ad code in `pro.ts` is the phone's and stays asleep here (`ADS_ON` is false).
- **No** widgets, ringtone, launcher icons, Size setting, Pro film or "play
  alongside other apps".
- **The player is always the record.** The phone can show the cover or only the words
  there too. That choice stays in the look (`playerStyle` in `look.ts`), because a
  backup carries one look for both, but nothing here shows it.
- **Settings stay on this computer.** The phones on an account share their settings;
  Windows gives none and takes none, so its look, sound and all else are its own. What
  the phones keep in the account is handed on untouched (`ownSettings` in
  `src/sync/model.ts`). Songs, playlists, likes, song edits, the bin and Pro do sync.
- **The phone's landscape column is off** (`COLUMN_QUERY` in `utils.ts`, the
  `data-win` mark in `index.css`): a wide window has its own layout.
- **Marble is the first record, and free.** It is the look of the turntable. On
  the phone it belongs to Pro.
- **Stickers on the header card** are for the phone layout, which has that card.
- **A page Settings opens** stands beside the record in a wide window and is the
  whole window under the title bar in a small one (`pageFrame` in `themes.ts`).
- **It is a window, not a web page** (`src/desktop/browser.ts`): no browser menu on a
  right click, no reload with Ctrl+R, and a file dropped on it does not open.

## Things worth knowing

- **One at a time.** A second start shows the MPTree that is already open
  (`first_instance` in `lib.rs`).
- **Names are read from the file's name.** Much music has no tags, only a name such as
  "Artist - Song (Official Video)". `src/desktop/names.ts` splits it for the screen, with
  the rest of the library to tell which side is the artist. Only shown: the title and
  artist of a song stay what the file says (the sync knows songs by those), and a name
  typed in Edit wins.
- **Out of sight, it rests.** The WebView draws a window that is minimised, or wholly
  behind others, as if someone looked at it. `lib.rs` finds out (`out_of_sight`) and
  tells the page, and then nothing turns or glides (`src/desktop/away.ts`). The music
  and the small player go on.
- **The scan is cached.** Tags are read once per file and kept for as long as
  the file does not change (`Tags` in `lib.rs`); the sync engine scans on
  every round. They are kept between runs too (`tags.json` in the cache folder), so
  a start only has to find the files. Fingerprints are kept the same way (`sync.rs`).
- **Program folders are skipped** (`SKIP_DIRS` in `lib.rs`): one anaconda3 has more
  folders than the rest of a user folder together. So is source code, a folder with
  `.git` in it, unless somebody chose that folder.
- **Files that are online only are left out.** A OneDrive file that is not on
  this disk would be downloaded by reading its tags.
- **Crossfade** is two `<audio>` elements changing places in volume
  (`AudioPlayerDesktop.ts`), as the phone has two MediaPlayers.
- **A cut** is a real file when the source is MP3 or WAV (`media.rs`), and two
  markers on the original otherwise, which the player keeps to itself.
- **A marker cut is not a file.** Its path is its source's. Deleting one for
  good takes it out of the bin and leaves the source where it is
  (`handleDeleteForever` and `handleEmptyBin` in `App.tsx`); before 0.1.2 it
  took the original song with it.
- **A WebM saved as .mp3** plays, and shows its length (`media.rs` reads it
  from the Matroska header; lofty goes by the name and gives up).
- **A song the scan no longer lists is not "deleted"** while its file is still
  there or its disk is not (a stick taken out, another music folder chosen):
  see `keepUnscanned` in `src/sync/engine.ts`. Counting it as deleted would
  put it in the bin on every device.

## The test build

```bash
npm run app:build:test   # src-tauri/target/release/mptree-desktop.exe
```

"MPTree Test" is a program of its own (`src-tauri/tauri.test.conf.json`): it runs
next to the real MPTree, with its own library, settings and Google sign-in. Pro can
be switched on and off in it, and it never has the shop (`.env.test`). It does list
the real songs on this computer, so a file deleted in it goes to the Recycle Bin.
A copy of the exe is all that is needed to hand it out.

It writes the same file as the other builds: build again before making a release.

## Trying the real window without touching your own library

The built app can be started on an empty profile, and driven from a script
through the WebView's debugging port:

```bash
export WEBVIEW2_USER_DATA_FOLDER="$PWD/.test-run/profile"
export WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS="--remote-debugging-port=9340"
src-tauri/target/release/mptree-desktop.exe
```

A test build also takes another name for all it keeps, so that it can be started
next to a "MPTree Test" someone uses: `export MPTREE_TEST_ID=net.mp-tree.desktop.check.test`.
Any name that ends in `.test` will do: its folders in AppData and its sign-in go
under that name. Every start needs it, a second one that is to be found too.

That profile has no account, so nothing syncs. Point it at a folder of copies
(`localStorage.mptree_desktop_folder`), and keep that folder under a name that
starts with a dot: the scan of the whole user folder skips those, so the copies
never show up in the real library. Songs in `Music\MPTree` are listed whichever
folder is chosen, and a cut is written there, so remove test cuts afterwards.
MPTree runs once at a time: close the real one first.

## Not there yet

- Buying Pro on Windows is built (a web checkout, `BillingDesktop.ts`) and
  switched off in public builds until the shop is approved: it is on when
  `VITE_CHECKOUT_URL` is set at build time.
- Updates do not install themselves. The app reads the `windows` block of
  `Website/version.json` once a day and points at `mp-tree.net/windows.html`.
- Code signing: the installer on the website is unsigned, so Windows warns about
  it. The signed way in is the Microsoft Store package: see `store/README.md`.
- Formats the WebView cannot decode are not scanned (see `AUDIO_EXTENSIONS`).
- A metered connection is not told apart from wifi, so songs sync on both.
- This PC cannot always build the release: the last link needs a few
  gigabytes of memory. Close the browser first if it fails with "out of
  memory".
