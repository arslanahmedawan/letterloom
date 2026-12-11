# Contributing to Letterloom

Thank you for considering a contribution. Letterloom is a small project with a simple stack: plain HTML, CSS and JavaScript, no bundler and no runtime framework. That makes it a good place to learn, experiment and ship a useful improvement quickly.

## Before you start

- For a bug, open an issue with the **Bug report** template. Include the browser, operating system, and the exported project JSON if possible. A screenshot or a short screen recording is gold.
- For a feature, open an issue first so we can agree on the shape before you spend time on it.
- For a security report, please **do not** open a public issue. Read [`SECURITY.md`](SECURITY.md).
- By participating you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).

## Development setup

```bash
git clone https://github.com/arslanahmedawan/letterloom.git
cd letterloom
npm test
npm start
```

Open <http://localhost:8123>. There is no build step; edit a file and reload.

The phone bridge needs two tabs (or two devices). Generate a pairing link from the right-hand panel and open it on the second device. WebRTC requires a network that allows it; if your network blocks peer-to-peer traffic the rest of the app still works.

## What to work on

Good first contributions:

- fix a typo or improve the English/French copy;
- add or improve a help topic;
- improve keyboard and screen-reader behaviour;
- make a drawing interaction smoother on a specific device;
- add a new demo alphabet (public domain or properly licensed);
- improve the README, screenshots or issue templates.

Larger areas where help is welcome:

- **New languages.** All strings and the guide live in `js/i18n.js`. Add a dictionary, a help array, a language button and the `lang` attribute handling. Keep the English fallback complete.
- **Variable fonts.** The engine currently emits one static font per weight. A `fvar`/`gvar` implementation would be a substantial but exciting contribution.
- **Better contour fitting.** The rasterise → marching-squares → simplify pipeline is deliberately simple. A vector stroke-expansion path or a least-squares curve fitter would improve file size and quality.
- **More OpenType features.** Kerning, `calt`, small caps, old-style figures. Start with the existing `GSUB` writer in `js/fontbuild.js`.
- **Export formats.** WOFF/WOFF2, a PDF specimen or an SVG font would all be useful.

## Code style

- Modern browser JavaScript (ES2020). No transpiler, no TypeScript, no framework.
- Prefer small functions and explicit names over clever one-liners.
- Keep the font engine (`js/fontbuild.js`) independent of the DOM and of the UI. It must remain usable from Node for tests.
- Use the existing CSS custom properties in `css/style.css`; do not introduce a second colour system.
- Do not add runtime dependencies unless there is a strong reason. The phone bridge is the only optional third-party feature.
- Preserve the existing formatting: two-space indent, double quotes in JavaScript, semicolons.
- Every new UI string must have an English and a French version.
- Do not commit generated ZIPs, exported fonts, screenshots of private work, or credentials.

## Testing

```bash
npm test
```

The suite runs with Node’s built-in test runner. If you change the font engine, add a test that would have failed before your change. Useful checks:

- `tests/fontbuild.test.js` builds fonts with a deterministic fake rasteriser.
- The test asserts sfnt checksums, required tables, `GSUB`, and ZIP byte order.
- For visual checks, export a font and open it in Font Book (macOS), Windows Settings → Fonts, or FontForge.

Please also try the app in at least one Chromium browser and one Firefox/Safari browser when your change touches canvas, pointer events or downloads.

## Pull requests

1. Fork the repository and create a branch: `git switch -c fix/mobile-canvas`.
2. Make one focused change. Avoid unrelated reformatting.
3. Run `npm test`.
4. Use a clear commit message in the imperative mood: `Fix accent placement on lowercase i`.
5. Open the PR with the template. Describe **what**, **why**, and how you tested it.
6. Link the issue it closes, if any.
7. Be ready for review comments. Small, focused PRs are merged much faster.

By submitting a contribution you agree to license it under the project’s GPL-3.0-or-later license and to the Developer Certificate of Origin (DCO): you certify that you wrote the contribution or have the right to submit it.

## Adding a language

1. Copy the `en` object in `js/i18n.js` to a new dictionary (for example `de`).
2. Translate every user-facing string, including the `help_topics` array.
3. Add the language to the two language switchers in `index.html`.
4. Add it to `applyLanguage()` in `js/app.js` (the button state and the dictionary lookup).
5. Test the welcome dialog, help dialog, preview dialog and the phone pad.
6. Add the language to the README and the manifest if appropriate.

## Licence of contributions

Letterloom is licensed under **GPL-3.0-or-later**. By contributing you confirm that your contribution can be distributed under that license. Third-party assets must carry a compatible license and be listed in [`NOTICE.md`](NOTICE.md).

Thank you for making Letterloom better.
