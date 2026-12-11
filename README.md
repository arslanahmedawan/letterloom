# Letterloom

### Draw your own font — in the browser.

**Letterloom** is a free, open-source **font maker** that turns your handwriting into a real typeface. Draw letters with a mouse, finger or stylus, preview them live, and export installable **OTF and TTF** font files. No account, no upload, no build step. Everything happens on your device.

[![Live demo](https://img.shields.io/badge/live_demo-Letterloom-d2472c?style=flat-square)](https://arslanahmedawan.github.io/letterloom/)
[![License: GPL-3.0+](https://img.shields.io/badge/license-GPL--3.0%2B-1b1a15?style=flat-square)](LICENSE)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-2f6b4f?style=flat-square)](CONTRIBUTING.md)
[![No dependencies](https://img.shields.io/badge/runtime_dependencies-0-a97a20?style=flat-square)](package.json)
[![Made with vanilla JS](https://img.shields.io/badge/vanilla-JS-f7df1e?style=flat-square)](js/)

![Letterloom’s three-column workshop: character set, drawing sheet and font settings](assets/screenshot.png)

![Import letters from an image, review automatic labels, then trace them into outlines](assets/import-image.png)

> **A font workshop, not a font generator.** You draw the letters. Letterloom handles the outlines, spacing, weights and OpenType packaging.

---

## Table of contents

- [Why Letterloom](#why-letterloom)
- [Features](#features)
- [Try it](#try-it)
- [Quick start](#quick-start)
- [How to use it](#how-to-use-it)
- [How it works](#how-it-works)
- [Project structure](#project-structure)
- [Configuration](#configuration)
- [Deploy your own](#deploy-your-own)
- [Testing](#testing)
- [Contributing](#contributing)
- [Credits and inspiration](#credits-and-inspiration)
- [License](#license)

---

## Why Letterloom

Most font editors are professional desktop applications with a steep learning curve. Letterloom is the opposite: a small, focused **browser font editor** that asks you to draw one letter at a time and then does the technical work.

It is useful for:

- making a **handwriting font** from your own script;
- turning a lettering sketch into a usable typeface;
- teaching typography, calligraphy or graphic design;
- prototyping display faces, logo lettering or zine titles;
- learning how OpenType fonts are put together — the whole engine is readable JavaScript.

Everything is local. There is no sign-up, no cloud project and no tracking. You can keep working offline once the page has loaded.

## Features

### Draw

- **157 characters** in the default set: uppercase, lowercase, accented letters, digits, punctuation and extras.
- **Three variants per character** for alternate shapes, swashes or different speeds of the same hand.
- **Import letters from an image** — upload a scan or photo, detect each glyph, review the suggested labels, and trace them into filled outlines automatically. Imported outlines keep their original thickness; the brush weight applies to letters you draw.
- **Live brush** with round joins, adjustable smoothing and five alignment guides.
- **Snap to guides**, ghost preview of the previous variant, undo, clear and keyboard shortcuts.
- Works with **mouse, touch and stylus**; the phone can act as a **wireless drawing tablet**.

### Typeset

- **Five weights**: ExtraLight, Light, Regular, Bold and Black, generated from the same strokes with a different pen width.
- Global **letter spacing** and **word space** controls.
- **Live text preview** with every drawn character, the three variants, your own text and the alphabet lines.
- Automatic **accent composition** — draw `A` and `´` and the `Á` is created for you.
- Automatic handling of **i / j dots** when stacking accents.

### Export

- Real **`.otf`** (CFF outlines) and **`.ttf`** (TrueType outlines) files, generated from scratch in the browser.
- One ZIP with every selected weight, a README and installation notes.
- Alternate letters are exposed as the OpenType stylistic sets **`ss01`** and **`ss02`**.
- Proper `cmap`, `name`, `OS/2`, `hhea`, `hmtx`, `GPOS`-free layout, checksums and sfnt directory.
- Project **save / open** as JSON, including import of FondFont project files, plus automatic local autosave.

### Built like a real product

- **Progressive web app**: installable, offline-capable, service-worker cached.
- **English interface** with a complete in-app guide and keyboard-friendly dialogs.
- **Responsive**: three columns on desktop, a step-by-step flow on mobile.
- **Accessible**: keyboard navigation, focus trapping in dialogs, reduced-motion support, labelled controls.
- **Private by default**: no analytics, no server, no fonts uploaded.
- **Zero runtime dependencies** for the core app — only two small vendored libraries for the optional phone bridge.

## Try it

**Live demo:** <https://arslanahmedawan.github.io/letterloom/>

Or open the app locally — see below.

## Quick start

Letterloom is a static site. There is no bundler and nothing to compile.

```bash
git clone https://github.com/arslanahmedawan/letterloom.git
cd letterloom
npm start          # or: python -m http.server 8123
# open http://localhost:8123
```

You can also double-click `index.html`, but the phone bridge and service worker need an HTTP origin to work properly.

### Requirements

- A modern browser (Chrome, Edge, Firefox or Safari).
- Node.js is only needed for the test runner. The app itself is plain HTML, CSS and JavaScript.

## How to use it

1. **Pick a character.** Start with `A`, or draw only the letters you need. A green pip under a tile means at least one variant exists.
2. **Or import an image.** Click **Import image** in the character panel, upload a photo or scan of your letters, review the detected labels, and import them as outlines. Automatic labels are a best guess and can be edited.
3. **Draw inside the frame.** The five guides are (top to bottom) accent, ascender, x-height, baseline and descender. Turn on **Snap to guides** to align the important points.
4. **Try the pen.** Smoothing removes hand jitter; stroke weight changes the thickness of every glyph. The ghost shows the previous variant.
5. **Add variants (optional).** Switch to `2` or `3` and draw an alternate shape. They become `ss01` / `ss02` in the exported font.
6. **Preview.** Click **Preview**, type a phrase and compare weights and variants.
7. **Set the typeface.** Choose a family name, letter spacing, word space and the weights to export.
8. **Export.** Letterloom writes the OTF/TTF files, zips them and downloads them. Install the font by opening the file and choosing **Install** (macOS/Windows) or copying it to `~/.local/share/fonts` (Linux).

Tip: save the **project JSON** somewhere safe. Browser storage can be cleared. Your drawings never leave the device unless you export them yourself.

### Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `←` / `→` | Previous / next character |
| `Ctrl`/`⌘` + `Z` | Undo the last stroke or clear |
| `Esc` | Close the current dialog |
| `Tab` / `Shift` + `Tab` | Move through controls (focus stays inside dialogs) |

### Phone as a tablet

1. Open **Your phone as a tablet** in the right column.
2. Scan the QR code with your phone, or copy the link.
3. Draw on the phone. Strokes appear on the desktop instantly.

Pairing uses a peer-to-peer WebRTC connection through the public [PeerJS](https://peerjs.com/) broker, with public STUN/TURN relays when a direct route is unavailable. The drawing data is encrypted in transit and travels between the two devices; temporary drops reconnect automatically and both screens show the live connection state. If your network blocks WebRTC, the rest of Letterloom still works offline.

## How it works

```
freehand strokes
      │
      ▼
smooth + resample ──► rasterise with a round brush ──► marching squares
      │                                                   │
      │                                                   ▼
      │                                          simplify contours
      │                                                   │
      ▼                                                   ▼
weight multiplier ────────────────► cubic curves (CFF) / quadratic curves (TrueType)
                                                          │
                                                          ▼
                                             cmap · name · OS/2 · hhea · hmtx
                                                          │
                                                          ▼
                                                 ZIP → .otf / .ttf
```

A few details that make the output feel like a typeface:

- **Brush expansion.** Strokes are not exported as lines; they are rasterised with a round brush and traced back into filled outlines. This is what allows the same drawing to become five weights.
- **Contour orientation.** Outer contours and holes are oriented differently for PostScript (CFF) and TrueType, so counters render correctly in both formats.
- **Optical spacing.** Each glyph gets a left/right side bearing; advances are measured from the inked width. Global tracking is baked into the advances.
- **Accents.** Base letters and accent marks are composed with a measured gap. `i` and `j` lose their dot before an accent is stacked.
- **Alternates.** Extra variants are emitted as real alternate glyphs and wired into `GSUB` single-substitution lookups for `ss01` and `ss02`.
- **No server.** The ZIP writer, CRC32, CFF `INDEX`/charstrings and TrueType `glyf`/`loca` tables are all written in plain JavaScript.

The engine lives in [`js/fontbuild.js`](js/fontbuild.js) and has no knowledge of the UI. It can be used from Node for tests or batch generation:

```js
const FontForge = require("./js/fontbuild.js");

const { files, zip } = await FontForge.build(project, {
  onProgress: (fraction, message) => console.log(fraction, message),
});
```

## Project structure

```text
.
├── index.html              # the workshop
├── pad.html                # phone drawing sheet
├── css/
│   ├── style.css           # main interface
│   └── pad.css             # phone interface
├── js/
│   ├── app.js              # state, canvas, UI, export flow
│   ├── fontbuild.js        # OTF/TTF engine (CFF + TrueType + ZIP)
│   ├── i18n.js             # English strings and the in-app guide
│   ├── imageimport.js      # image import: segmentation, labelling, outline tracing
│   ├── pair.js             # PeerJS phone bridge
│   ├── pad.js              # phone drawing logic
│   ├── config.js           # local configuration
│   ├── demo-glyphs.js      # public-domain Hershey demo alphabet
│   └── vendor/             # PeerJS + QR code (MIT)
├── assets/                 # icons, screenshots, OG card, fonts
├── tests/                  # Node test runner suite
├── tools/                  # demo generator, mock build
├── sw.js                   # offline cache
├── manifest.webmanifest    # PWA manifest
└── .github/                # workflows, issue and PR templates
```

## Configuration

Edit [`js/config.js`](js/config.js):

```js
// Use a self-hosted PeerJS server instead of the public broker
window.LETTERLOOM_PAIR_SERVER = "";

// Absolute URL for pad.html when the app is opened from file://
window.LETTERLOOM_PAD_BASE = "";

// Optional: replace the default public STUN/TURN servers with your own
window.LETTERLOOM_ICE_SERVERS = [ /* { urls, username, credential } */ ];

// Footer repository link
window.LETTERLOOM_REPO_URL = "https://github.com/arslanahmedawan/letterloom";
```

Other easy customisations:

- **Character set:** `GROUPS` in [`js/app.js`](js/app.js).
- **Weights and multipliers:** `WEIGHTS` in [`js/app.js`](js/app.js).
- **Canvas and guide geometry:** `CANVAS` in [`js/app.js`](js/app.js) and the matching defaults in [`js/fontbuild.js`](js/fontbuild.js).
- **Design tokens:** the `:root` block in [`css/style.css`](css/style.css).
- **Strings and guide content:** [`js/i18n.js`](js/i18n.js).

## Deploy your own

### GitHub Pages (included)

1. Fork or clone the repository.
2. Push it to GitHub.
3. In **Settings → Pages**, choose **GitHub Actions** as the source.
4. The workflow in [`.github/workflows/pages.yml`](.github/workflows/pages.yml) publishes the site on every push to `main`.
5. Update the absolute URLs in `index.html` (`canonical`, `og:url`, `og:image`), `sitemap.xml`, `robots.txt` and `js/config.js`.

### Any static host

Upload the repository as-is to Netlify, Cloudflare Pages, Vercel, Neocities, an S3 bucket or any web server. There is no build command and no environment variable.

The phone pad uses `pad.html` on the same origin, so keep both files together.

## Testing

```bash
npm test
```

The suite uses Node’s built-in test runner and covers:

- marching-squares contour closing;
- OTF and TTF table directories and required tables;
- whole-file sfnt checksums;
- `GSUB` alternate substitution;
- ZIP structure and little-endian signatures;
- rejection of empty projects.

To validate an exported font with Python and FontTools (optional):

```bash
pip install fonttools
python - <<'PY'
from fontTools.ttLib import TTFont
f = TTFont("LoomSans.otf")
f.ensureDecompiled()
print(f.keys())
print(len(f.getBestCmap()), "codepoints")
PY
```

## Contributing

Contributions are very welcome — bug reports, translations, new demo alphabets, accessibility fixes, documentation and code.

Please read [CONTRIBUTING.md](CONTRIBUTING.md) and follow the [Code of Conduct](CODE_OF_CONDUCT.md). Good first issues are labelled [`good first issue`](https://github.com/arslanahmedawan/letterloom/labels/good%20first%20issue).

Ways to help without writing code:

- try the app on your phone, tablet or an unusual browser;
- export a font and tell us what your design app did with it;
- improve the interface copy or the in-app guide;
- share a screenshot of a typeface you made.

## Credits and inspiration

Letterloom is an independent, clean-room implementation inspired by the excellent [**FondFont**](https://fondfont.studioroutinestudio.com/) by [Studio Routine](https://studioroutinestudio.com/) (Margaux Minodier). FondFont is free software under GPL-3.0+; its name and visual identity are reserved. Letterloom is not affiliated with or endorsed by Studio Routine, and it does not copy FondFont’s code, text or branding.

- **Hershey fonts** — the demo alphabet is derived from the public-domain Hershey “Sans 1-stroke” data, via the MIT-licensed [hersheytext](https://github.com/techninja/hersheytext) project. See [`NOTICE.md`](NOTICE.md).
- **DM Sans** — bundled under the SIL Open Font License.
- **PeerJS** — MIT, for the peer-to-peer phone bridge.
- **qrcode-generator** — MIT, for the pairing QR code.
- The OpenType specification, the CFF and TrueType table formats, and the many public write-ups that make this kind of project possible.

Full third-party notices: [`NOTICE.md`](NOTICE.md).

## License

**Code:** GNU General Public License v3.0 or later ([`LICENSE`](LICENSE)). You can use, study, share and modify Letterloom; derivative distributions must remain free software under the same license.

**Your fonts:** the typefaces you draw with Letterloom are **yours**. The GPL applies to the Letterloom code, not to the font files you create. Export them, sell them, embed them — the choice is yours. Edit the copyright, license and license URL fields in the project JSON if you want a different notice inside the font metadata.

**Bundled assets:** fonts are under the SIL OFL; PeerJS and qrcode-generator are MIT; the Hershey demo data is public domain. See [`NOTICE.md`](NOTICE.md).

---

<p align="center">
  <strong>Draw a letter. Make a typeface.</strong><br>
  If Letterloom helps you, a ⭐ on GitHub helps other people find it.
</p>
