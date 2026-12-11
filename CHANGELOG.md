# Changelog

All notable changes to Letterloom are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.3.0] — 2026-12-11

### Added

- **Import letters from an image.** Upload a photo or scan, automatically segment each glyph, get suggested labels, review them, and trace the letters into editable strokes.
- Two assignment modes: automatic letter recognition, or reading the detected glyphs in a custom sequence (for alphabet sheets).
- Recognition uses a built-in template classifier across several type families; the labels can be corrected before importing.
- Auto-tracing converts each glyph into a filled vector outline, so imported letters keep the exact shape and thickness of the image. They remain undoable and can be exported like drawn letters.
- Import into any of the three variants, optionally overwriting existing letters. The import is undoable.
- Light-on-dark background support.

## [1.2.1] — 2026-12-11

### Fixed

- The phone pad’s reconnect layer was always visible because an author `display: grid` rule overrode the `hidden` attribute. It now correctly disappears when connected. This was the “Connecting to the desktop… / Try again” screen.
- Added a global `[hidden]` guard so no overlay or hidden panel can leak through in either the desktop app or the phone pad.
- The phone hint now disappears as soon as the pad is connected.

## [1.2.0] — 2026-12-11

### Changed

- The desktop drawing sheet is now much larger: previous/next navigation moved below the sheet, so it can use the full centre column (up to 480 × 548 px on large screens instead of 340 × 390 px).
- Asset URLs are versioned (`?v=1.2.0`) so a phone that has visited before cannot keep running an old cached pad script.
- The phone bridge now uses public STUN and TURN relays (configurable in `js/config.js`) to connect across more restrictive networks.

### Fixed

- Phone-pairing event handlers are now tied to a connection generation, so a closing stale connection can no longer trigger a reconnect loop or a false “connection was lost” state.
- The previous/next buttons are now part of the drawing toolbar, which keeps them accessible without shrinking the canvas.

## [1.1.1] — 2026-12-11

### Fixed

- The phone pad no longer shows a permanent “connection was lost” screen after a temporary WebRTC drop. It now shows “Reconnecting…”, retries automatically, and recovers without rescanning.
- The desktop and phone now exchange heartbeats, so a stale “Phone connected” state is replaced with “Phone disconnected” when the phone really goes away.
- Closing or backgrounding the phone no longer leaves the desktop claiming it is still connected.

### Changed

- The drawing sheet’s internal margins were reduced on all four sides, so the drawable area fills the frame instead of sitting in a large border.

## [1.1.0] — 2026-12-11

### Changed

- The interface is now **English-only**. The French dictionary, language switcher and French guide content were removed.
- New light, airy visual system: cool paper background, white rounded cards, blue accent, sans-serif headings and DM Sans throughout.
- The drawing sheet is capped at a smaller, more comfortable size (340 × 390 px on desktop).
- The progress counter moved to its own full-width strip so “1 / 157 characters drawn” is always visible, with a percentage.
- New matching favicon, app icons, social card and screenshots.
- Removed the unused Fraunces font and updated third-party notices.

## [1.0.0] — 2026-12-11

### Added

- Browser font workshop with a three-column desktop layout and a step-by-step mobile flow.
- 157-character set: uppercase, lowercase, accented letters, digits, punctuation and extras.
- Three variants per character, exported as OpenType stylistic sets `ss01` and `ss02`.
- Five weights generated from the same strokes, with adjustable pen weight and smoothing.
- Live text preview with weights, variants, size and spacing.
- Automatic accent composition, including dot removal for `i` and `j`.
- Native OTF (CFF) and TTF (TrueType) writers, a ZIP writer and sfnt checksums, all in plain JavaScript.
- Project save/open as JSON, autosave to local storage and validation on import.
- Import of existing FondFont project JSON files (settings, glyphs and variants).
- Phone-as-tablet mode over PeerJS with QR pairing.
- English interface with a complete in-app guide.
- Offline support through a service worker and an installable web app manifest.
- Node test suite, mock font builder and demo alphabet generator.
- GitHub Pages deployment workflow, issue templates and contributor documentation.

### Known limitations

- Static fonts only; no variable-font `fvar`/`gvar` output yet.
- No kerning table; spacing is controlled per glyph plus global tracking.
- Alternate variants require the `ss01`/`ss02` OpenType features in the consuming app.
- The rasterise → trace pipeline favours robustness over minimum file size.
- Image import is a best-effort recogniser: labels may need correction, and imported outlines keep the image’s thickness rather than following the brush-weight slider.
