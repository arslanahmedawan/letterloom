# Third-party notices

Letterloom’s own code is licensed under **GPL-3.0-or-later**. The following assets and libraries are distributed with the project under their own compatible licenses.

## Fonts

### DM Sans

- Files: `assets/fonts/dm-sans-latin.woff2`, `assets/fonts/dm-sans-latin-ext.woff2`
- Copyright: Colophon Foundry / Google Fonts contributors
- License: SIL Open Font License 1.1 — see `assets/fonts/OFL-DMSans.txt`
- Source: <https://fonts.google.com/specimen/DM+Sans>

## Demo alphabet

The “Load demo alphabet” data in `js/demo-glyphs.js` is derived from the **Hershey “Sans 1-stroke”** font. Hershey fonts were created by Allen V. Hershey at the U.S. National Bureau of Standards and are in the **public domain**.

The data was extracted from the `hersheytext` package:

- Project: <https://github.com/techninja/hersheytext>
- License: MIT — see `assets/LICENSE-hersheytext.txt`

## Libraries

### PeerJS

- File: `js/vendor/peerjs.min.js`
- License: MIT — see `js/vendor/peerjs.LICENSE.txt`
- Project: <https://peerjs.com/>

### qrcode-generator

- File: `js/vendor/qrcode.js`
- License: MIT — see `js/vendor/qrcode-generator.LICENSE.txt`
- Project: <https://github.com/kazuhikoarase/qrcode-generator>

### Public WebRTC relays

The optional phone bridge uses the public PeerJS broker and public STUN/TURN relays (Open Relay Project) when a direct peer-to-peer route is unavailable. These are external services, not bundled assets; their availability is outside Letterloom’s control and can be replaced in `js/config.js`.

- <https://peerjs.com/>
- <https://www.metered.ca/tools/openrelay/>

## Inspiration

Letterloom is an independent implementation inspired by **FondFont** by **Studio Routine** (Margaux Minodier):

- <https://fondfont.studioroutinestudio.com/>
- <https://studioroutinestudio.com/>

FondFont is free software under GPL-3.0-or-later; its name, title and visual identity are reserved. Letterloom does not include or copy FondFont’s source code, text or brand assets, and is not affiliated with or endorsed by Studio Routine. The project exists because FondFont demonstrated how delightful a small, local font workshop can be.

## Specifications and knowledge

The font engine is written from the OpenType, CFF and TrueType specifications, plus public documentation of the CFF `INDEX`/charstring encoding, `glyf`/`loca`, `cmap`, `GSUB` and sfnt checksums. No code from those specifications is copied; the implementation is original.
