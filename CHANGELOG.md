# Changelog

All notable changes to Letterloom are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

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
- English and French interface and a complete in-app guide.
- Offline support through a service worker and an installable web app manifest.
- Node test suite, mock font builder and demo alphabet generator.
- GitHub Pages deployment workflow, issue templates and contributor documentation.

### Known limitations

- Static fonts only; no variable-font `fvar`/`gvar` output yet.
- No kerning table; spacing is controlled per glyph plus global tracking.
- Alternate variants require the `ss01`/`ss02` OpenType features in the consuming app.
- The rasterise → trace pipeline favours robustness over minimum file size.
