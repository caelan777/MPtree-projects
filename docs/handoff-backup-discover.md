# Handoff: backups and Discover downloads (after test build 142)

> **Status 29 Nov 2026:** done in test build 143 (versionCode 177, 1.7.2, this
> branch): every item under "Open" except 12 (the Windows app) and the phone
> checks. Also fixed: L's "Storage permission needed" after clearing the app's
> data (restore asks for music access first; unpack reuses a same-size file and
> tries "name (2).mp3" when Android refuses a file a former install made).
> The notes below are the state before that build.

For the next Claude session on Caelan's PC. Goal of that session: fix every
open problem below, then make test build 143 so Caelan can try it on a phone.

## Where the code is

- Worktree `tmp-edit/wt-142`, local branch `backup-discover-fixes`, cut from
  `cfba891` (test build 142, 1.7.1, the head of `origin/claude/peaceful-brahmagupta-q1f0zy`).
- **Nothing is committed and nothing is pushed.** All work is in the working tree.
- Three changed files are build output, not work: `android/app/capacitor.build.gradle`,
  `android/capacitor.settings.gradle`, `src/licences.json`. Leave them out of a commit
  unless the build needs them.
- Next free Android versionCode is 177, next test build is 143 (see memory `mptree-pro`).
  Use the `mptree-release` skill for the build.

## What is done (in the working tree)

Backups (making):
- Each song gets its own name in the zip (`entryNames` in `src/backupPick.ts`,
  `musicNames` in the backup JSON). Before, of two songs called "01 Intro.mp3" only
  one went in and on restore both pointed at it.
- The zip is made in `<cache>/backups/` instead of `Download/` and cleared after an
  hour (`BackupPlugin.tidy`, called from `openBackup`) or by the next backup. Old
  versions left every backup in Download forever.
- The done screen says how many songs could not be read (`packed.failed`).
- JSON is no longer pretty-printed (covers make it big).
- Screen stays on while packing and unpacking (`keepAwake`); pack always ends, also
  on an unexpected exception.

Backups (restoring):
- A restore no longer wipes the phone's own cut tracks, and restored cuts keep their
  own id (`importBackup` in `src/storage.ts`, `remapKey`/`songKey` in `backupPick.ts`).
  Before, a cut came back as the whole song and pushed that song out of Songs.
- Songs already on the phone (same path, same size) are used where they are, not
  unpacked a second time (`keep` map in `BackupPlugin.unpack`). Before, a restore on
  the same phone put every song in twice.
- Only songs that were really unpacked or found are pointed at; missing ones are
  counted and shown on the done screen ("N songs were not in the backup").
- Unpack writes straight under the song's own name (Android 11+ refuses non-audio
  files such as ".part" in Music). A name taken by another song or by a former
  install gets "name (2).mp3".
- Room is checked before the backup is copied in (`readPicked`).
- The media scan after a restore may wait up to 5 minutes (`maxWaitMs`).
- Settings only come back when "All songs" is picked (`restoreOf`).
- Pre-1.6.3 JSON backups: the `.nomedia` in their folder is removed and songs still
  in their own place are used there.
- Restored songs are claimed for sync (below).

Sync (`src/sync/engine.ts`, `src/sync/model.ts`):
- `apply` keeps playlist songs that have no fingerprint yet (just restored) in place.
  Before, the first sync after a restore dropped them: restored playlists came back empty.
- `claimSongs(paths)`: songs this phone got on purpose (Discover download, restore).
  Only when signed in, kept a week. In `libraryCycle`: a claimed song the account does
  not know is this phone's to describe (not "fresh"); one the account has in its bin
  comes out of it (`markRestored`). One the account knows and keeps is left to the
  account (otherwise play counts would double). This fixed: Discover downloads losing
  name and cover, and going into the bin when downloaded again.

Discover:
- Covers are fetched by the phone (`Sync.fetchPicture` in `SyncPlugin.java`). The
  page's fetch goes through CapacitorHttp, which garbles pictures: most downloads had
  no cover.
- Name, artist and genre are set at once; the cover follows. An old bin entry with
  the same path is removed (`discoverSaved` in `App.tsx`).
- Downloads have their own two threads (`web` executor), not the three sync shares.
- A page or message instead of a song is refused (`NOT_AUDIO`: content type and first
  bytes); half downloads older than a day are removed.
- The saved list changes one at a time (`changeSaved` queue); `forgetSaved` by full
  path; a track counts as in Songs also by its save name (after a restore or on a new
  phone); double taps cannot start two downloads; temp file name from a hash of the id.
- `publishToMusic` finds the path from DISPLAY_NAME when MediaStore's DATA is empty.

Android:
- Android 9 and older ask WRITE_EXTERNAL_STORAGE together with reading (`audio28`
  alias in `MusicScannerPlugin`; `hasAccess` still checks reading only).
- `android:requestLegacyExternalStorage="true"` for Android 10.
- `share_paths.xml` has `cache-path backups/`.

Translations: three new or changed strings, in `i18n-nl.ts`, `i18n-es.ts`, `i18n-ru.ts`.

Checked: `npx tsc -b`, `npx vitest run` (105 pass, new `src/storage.test.ts` and new
cases in `backupPick.test.ts` and `sync/model.test.ts`), `npm run build`, Java compile
(`./gradlew :app:compileDebugJavaWithJavac`), lint at its old baseline (no new problems
in the changed files). **Nothing tried on a phone.**

## Open: fix these next

### 1. L's report (a tester, chat on 29 Nov): most important
L edited names, artists and covers of a playlist's songs; on a later opening they were
default again. Restoring a backup brings them back "for like 5 sec", then default again.

Most likely cause (sync on, songs on the phone twice): restores in 1.7.0/1.7.1 put every
song in a second time (Music/MPTree/MPTree_Backup_...). Sync knows a song by its
fingerprint, so original and copy are one key. `buildLocal` in `src/sync/model.ts`
(around line 179, `if (c) doc.songs[key] = c`) keeps the record of the **last** file
read for that key. The copies are newest, so they come first; the original comes last
with only play counts, overwrites the copy's names and cover, and `apply` then writes
that onto both. That is the revert a few seconds after a restore, and an edit on one
copy is lost the same way.

Fix to build: in `buildLocal`, combine the records of all files with the same key
instead of overwriting (likes OR, play counts the highest, `lastPlayedAt` the latest,
for text fields and covers the value that was changed here; may need the base passed
in, or merge can pick per field the candidate that differs from the base). Add a
model test with two paths of one fingerprint. Also offer a way to remove the duplicate
copies a 1.7.x restore made (the Cleanup sheet or sync's doubles may already help;
check `findDoubles`).

Second possibility if L is not signed in: `loadMeta` returns `{}` on any failure, so a
meta store that fails to load (very many covers) looks like everything reset, and
Done after a restore reloads the app. Check how big meta can get and make a failed load
not end in an empty write.

Questions Caelan sent or will send L: signed in to an MPTree account? A Pro day from an
ad? Songs showing twice in Songs? Which version? Restored on the same phone, how often?
L also has a screen recording; ask Caelan to put it in the project and look at it
frame by frame (ffmpeg).

### 2. UX, the five most important
1. A backup can only go to Drive, OneDrive or Dropbox. Add "Another app" (share sheet)
   and "Save on this phone" (ACTION_CREATE_DOCUMENT). Matters for Huawei and Yandex users.
2. The size on the pick screen is a guess at 256 kbps (`bytesOf`); FLAC or WAV
   libraries are far bigger, so "about 1 GB" turns into "phone full, needs 4 GB". Use
   the real sizes (`BackupNative.room` already reads them).
3. No stop while reading or restoring a big backup (only while packing). Add one.
4. Discover shows a song in the bin as "In your Songs" (`libraryNames` includes the
   bin) and will not download it. Show it as in the bin, and let the button bring it back.
5. Every Discover failure says "Check your connection" (also `NOT_AUDIO`, 403, 404),
   gone after 3 s, no retry. Say what happened and offer Try again.

### 3. Smaller
6. Done after a restore with settings restarts the app without a word: say so first.
7. A restored playlist with the same name as one here becomes a second one of that name.
8. A Discover download that Android stops in the background disappears silently.
9. A downloaded tile in Discover does nothing on tap; it could play the song.
10. Backup home says settings "always go along"; they now come back only with All songs.
11. No warning on mobile data before a big Discover download (WAV can be hundreds of MB).
12. The Windows app (`Desktop/`) should get the same backup changes later.

### 4. Needs a phone
- Large backup to Drive: the zip now lives in the cache and is deleted after an hour or
  by the next backup. Check Drive copies it at once and the upload does not break.
- Restore on the same phone (no duplicates), playlist-only restore, restore after a
  reinstall, Discover download signed in (name, cover, not in the bin), re-download of
  a song that was thrown away, Android 9 and Android 10 if a phone is around.

## Build notes
- JDK: `export JAVA_HOME="/c/Program Files/Android/Android Studio/jbr"`.
- Memory is tight: Gradle with `--no-daemon`, and if needed `-Xmx900m --max-workers=1`
  (memory `mptree-windows-build-memory`). Analysis scripts must not hold full frames
  or big arrays.
- The worktree needs `keystore.properties`, the `.jks` and `local.properties` for a
  signed build (they were copied in for test 142).
