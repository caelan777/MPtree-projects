# Dashboard

One page with every MPTree number on it: downloads, Play, website visitors,
and the state of the closed test. Built because those numbers live in
five places that never talk to each other, so there was no single answer to
"is this working".

## How it works

Two halves, and the split is forced rather than chosen.

A published artifact cannot fetch anything. Its content security policy blocks
every outbound request, so the page physically cannot call GitHub, Cloudflare
or Google itself. So:

- **`collect.mjs` runs here.** It holds the credentials, calls every API, and
  writes `data.json`.
- **The page holds no keys.** It calls nothing outside itself. The latest
  numbers are baked into it at build time, and its own small database holds
  the history: one row per day under `history/<date>`.

The upside of being forced into this shape: no key ever leaves this machine,
and the published page is safe to open anywhere.

## Refreshing it

The scheduled task "MPTree dashboard verversen" (Claude desktop app, every three
hours) does it on its own:

1. runs `node Dashboard/collect.mjs` (PowerShell),
2. writes the whole `data.json` into the artifact's database as `live/latest`,
3. writes `snapshot` as `history/<snapshot.date>`.

The page listens to `live/latest` and redraws by itself when a newer
`collectedAt` arrives, so a refresh needs no republish. Republish
`dashboard.build.html` only when `dashboard.html` itself changed (or
RELEASES did). The numbers baked into that file are the fallback for when the
database cannot be reached.

How fresh that is depends on the source, not on the page: Cloudflare and the
app counter are minutes old, Google Play's reports arrive 2 to 4 days late (the
page says "t/m" per source), AdMob is not connected yet.

The page shows the time of the last refresh, and says so plainly when that is
more than two days old.

## The page

White and black ink, with violet as the one accent: the open source, the
selected range and tile, the main line in each chart, and every explanation.
(The app keeps violet for selection only; this internal page uses it as its
accent because Caelan asked for one.)

A side panel lists each source as its own view (`#overzicht`, `#play`, `#app`,
`#pro`, `#web`, `#releases`, `#geschiedenis`, `#bronnen`); on a phone it turns
into a row of buttons. Each view opens with a "Zo lees je dit" box, and every
metric carries a plain Dutch explanation (`info` in `buildMetrics`).

The overview starts with "Vandaag tot nu toe": the unfinished day from the app
counter and Cloudflare, which both count in UTC days. Google Play is not in it,
because Google delivers days late. Below that, a range picker (7, 28, 90 days,
all) and a compare switch scope everything; the tiles pick the metric in the
large chart; every chart has a crosshair tooltip (mouse, touch, arrow keys).
Sources keep 180 days so 90 days can be compared with the 90 before.

## What needs setting up

Nothing is required to get started: downloads and site health already work.
The rest is two independent jobs, and a stall on one does not block the other.

Copy the credentials file first:

```bash
cp Dashboard/secrets.env.example Dashboard/secrets.env
```

### 1. Cloudflare, about five minutes

Website visitor numbers and deploy history.

1. Cloudflare dashboard, **My Profile**, **API Tokens**, **Create Token**,
   **Create Custom Token**.
2. Give it two read permissions:
   - Zone, Analytics, **Read**
   - Account, Cloudflare Pages, **Read**
3. Zone Resources: include mp-tree.net. Account Resources: your account.
4. Paste the token into `secrets.env` as `CLOUDFLARE_API_TOKEN`.

The account and zone ids are already filled in, so the token never has to look
them up. Without them it would need a third permission, Zone, Zone, Read.

These are read-only permissions. The token cannot change anything, and it
cannot deploy.

### 2. Google Play, about thirty minutes, the fiddly one

1. **Play Console**, Setup, **API access**. Link a Google Cloud project, or let
   it create one.
2. In **Google Cloud**, that project, APIs and Services: enable the **Google
   Play Android Developer API**.
3. Still in Google Cloud, IAM, **Service Accounts**, create one. Then Keys,
   Add Key, Create new key, **JSON**. A file downloads.
4. Save that file as `Dashboard/play-service-account.json`. It is gitignored.
   Treat it like the keystore: anyone holding it can read everything about the
   app in your Play Console.
5. Back in **Play Console**, Users and permissions, invite the service account
   by its email address (it ends in `.iam.gserviceaccount.com`). Give it view
   access, and tick **Download bulk reports**.
6. Play Console, **Download reports**, Statistics. Copy the `gs://` bucket name
   shown there into `PLAY_REPORTS_BUCKET` in `secrets.env`.

Step 5 is the one people skip, and without it the install reports stay
invisible even though everything else authenticates fine.

## What the API will never give you

Not an oversight, these have no path at all:

- **Closed test opt-ins, and how many of the fourteen days have passed.** No
  Google API exposes either. They exist only in the Play Console screen. Type
  them into the dashboard; it does the counting from there.
- **Instagram, TikTok and X followers.** Instagram needs a Business account
  plus a Meta app, X's cheapest API tier is a hundred dollars a month, and
  TikTok's API is built for posting rather than reading your own numbers. Typed
  in, stamped with the date, so an old number looks old.
- **Gmail.** Would need its own OAuth app. The feedback address is a link.

## Files

| Path | Role |
|---|---|
| `collect.mjs` | Runs every source, writes `data.json` |
| `sources/github.mjs` | Release download counts, commits. No setup |
| `sources/site.mjs` | Live `version.json` against `versions.js`. No setup |
| `sources/cloudflare.mjs` | Zone analytics and Pages deploys. Needs a token |
| `sources/play.mjs` | Reviews, installs (3 months, per country), crashes, ratings and store listing conversion from the reports bucket |
| `sources/counter.mjs` | The app's anonymous counter (`/a/<platform>/<event>`), per day and country, from Cloudflare. Same token |
| `schermkaart.html` | The MPTree screen map, published next to the page and opened from the side panel. Its screenshots (`s/*.webp`) are copied from the schermkaart artifact on publish |
| `dashboard.html` | The page template; `collect.mjs` bakes the numbers and the brand mark into `dashboard.build.html`, which is published at https://claude.ai/artifact/Hd9k4mCcz9oQD9PTfQJnzu (since 10 November 2026; the September one is the old page) |
| `tv-numbers.mjs` | Collects, then puts the few numbers the TV shows in a secret gist (daily, Task Scheduler "MPTree TV numbers") |
| `secrets.env` | Credentials. Gitignored |
| `data.json` | Output. Gitignored |

No shared abstraction between the sources on purpose. Four APIs with four
different authentication schemes have nothing real in common, and a base class
here would be the premature abstraction `CLAUDE.md` warns off.

## A note on privacy

The website numbers are read from Cloudflare's own edge counts. No tracking
script was added to the site, no cookie is set, and no visitor's browser makes
a request to anything extra. That was a deliberate choice over Cloudflare's Web
Analytics product, which gives per page paths but only by loading a beacon from
a tracking host on every visit. The privacy page was updated to say what is
counted, in the same breath as the app's promise that it collects nothing.
