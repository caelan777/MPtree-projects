# MPTree Website

The official site, live at mp-tree.net. Plain HTML and CSS, no build step and no
dependencies. `_redirects` keeps this file itself from being shown there.

```
Website/
├─ index.html          the homepage
├─ download.html       the two stores
├─ privacy.html        privacy policy (Google Play links to it)
├─ 404.html            every address that is not there
├─ test.html           the test build page, unlisted and noindex
├─ demo/               an old web build of the app, not linked
├─ favicon.ico         for whoever asks for it by name; the pages use assets/icon/
├─ robots.txt, sitemap.xml, ads.txt, app-ads.txt, version.json
├─ _headers            Cloudflare Pages caching and security headers
├─ _redirects          old addresses
└─ assets/
   ├─ site.css         all styling
   ├─ site.js          the record, the Android/Windows switch, the folded features
   ├─ tokens.css       copied from Branding/tokens (do not edit here)
   ├─ img/             mark SVGs, the record, the screenshots, the store badges
   └─ icon/            favicons and apple touch icon
```

## Local preview

```bash
npx serve Website
```

Links between the pages leave out `.html` (`/privacy`, `/download`), as Cloudflare
redirects the long ones. `npx serve` understands those; a plain file server does not.

## Deploying

Cloudflare Pages, framework preset **None**, build command **empty**, output directory
**Website**. Every push to `main` republishes.

## Notes

* The site is pinned to the dark ground with `data-theme="dark"` on `<html>`. That is
  deliberate: dark is MPTree's home and the hero photograph only reads there.
* `tokens.css` is a copy from `Branding/tokens/`, following the workspace rule of
  preferring duplication over shared packages. If brand tokens change, copy the file again.
  The site's small grey text is set one step lighter at the top of `site.css`, so that all
  of it passes WCAG AA.
* **The record is the hero background and turns as you scroll.** `site.js` maps scroll
  position to a `--rot` custom property at 0.18 degrees per pixel, batched into one
  animation frame per scroll burst, and skipped entirely when the reader prefers reduced
  motion. The copy sits over the record on purpose.
* **The source image must stay a centred, top-down record.** `vinyl.webp` is a full disc
  whose centre is the exact centre of the image, verified to within half a pixel. That is
  what makes it read as spinning on its spindle. An angled or off-centre crop rotates like
  a tumbling ball instead, which is exactly what the first attempt got wrong.
* **The white label does not rotate with the record.** A real one would, but the brand
  forbids rotating the mark, so the label is a separate concentric layer.
* **The screenshots are real.** `Branding/store/app-screens/capture/` and
  `Desktop/scripts/site-shot.mjs` take them, as PNG and JPG. The pages load the small
  versions that `node Branding/build-site-images.mjs` makes of those, so run it after a
  new capture. It also makes the phone's record and `favicon.ico`.
* **A new page** needs a title, a description, a canonical link, the `og:` lines, a line in
  `sitemap.xml`, and the footer with Privacy Policy.
* There is no form and no backend. Mail goes through `mailto` links, which Cloudflare hides
  from address harvesters (Email Address Obfuscation).
* Visitors are counted by Cloudflare from the requests themselves, without a script or a
  cookie. See `Dashboard/README.md`.

## Asset versioning, do not skip this

`_headers` tells Cloudflare to cache everything under `/assets/` as `immutable` for a year,
and the filenames are not content hashed. So the asset links carry a version query.

**Whenever you edit a file under `assets/`, bump the `?v=` on every link to it**, in all the
pages, otherwise returning visitors keep the old file for up to a year. For the stylesheet:

```bash
grep -rn "site.css?v=" Website/*.html
```

Do not open the new `?v=` address before the deploy is live: Cloudflare would keep the old
file under the new number.

## Pro on Windows: the web checkout

The Windows app sells Pro through a web checkout (Lemon Squeezy). Two small
functions in `functions/api/` at the repository root (Cloudflare Pages looks
for them beside the project root, not inside `Website/`) connect a payment to an MPTree account:

- `pay.js` is the webhook the payment service calls. A paid order writes the
  account's tag down; a refund removes it.
- `pro.js` answers the app: does this tag have Pro?

All that is kept is the tag (a hash of the account, never the email) and the
order number, in a Cloudflare KV namespace.

One-time setup, in the Cloudflare dashboard, on the Pages project:

1. Storage and databases, KV: create a namespace, for example `mptree-pro`.
2. Pages project, Settings, Bindings: add a KV binding named `PRO` to it.
3. Settings, Variables and secrets: add the secret `LEMON_WEBHOOK_SECRET`, a
   long random text you make up. Optional: `LEMON_ALLOW_TEST` set to `1` while trying the checkout in
   test mode (without it test payments are ignored; take it out again before
   the shop opens), and `LEMON_PRODUCT_ID`, so only orders
   of that product count.
4. In Lemon Squeezy, Settings, Webhooks: add `https://mp-tree.net/api/pay`
   with the same secret, for the events `order_created` and `order_refunded`.
5. Put the product's checkout link in `VITE_CHECKOUT_URL`, in `Desktop/.env.local`
   (not in the repository; read by
   `Desktop/src/desktop/BillingDesktop.ts`), and build the app. Without it the
   Windows app does not sell Pro.

A new deploy is needed after steps 2 and 3 before the functions see them.
