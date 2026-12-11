/*!
 * Letterloom — interface strings (English / Français)
 * Copyright (c) 2026 Letterloom contributors · GPL-3.0-or-later
 */
(function () {
  "use strict";

  const en = {
    brand_sub: "font studio",
    skip: "Skip to drawing",
    progl: "characters drawn",
    help: "Guide",
    preview: "Preview",
    s1: "The set",
    s2: "The drawing",
    s3: "The font",
    all: "All",
    todo: "To do",
    demo: "Load demo alphabet",
    variant: "variant",
    prev: "Previous character",
    next: "Next character",
    stage_note: "draw inside the frame",
    zone: "Drawing area. Draw the selected character.",
    hint: "Draw with your mouse, finger or stylus",
    kbd_move: "change letter",
    kbd_undo: "undo",
    undo: "Undo",
    clear: "Clear glyph",
    t_pen: "The pen",
    smooth: "Smoothing",
    weight: "Stroke weight",
    snap: "Snap to guides",
    ghost: "Show previous variant",
    t_font: "The typeface",
    fname: "Family name",
    trk: "Letter spacing",
    wsp: "Word space",
    reset_spacing: "Reset spacing",
    t_weights: "Weights to export",
    weights_note: "Each weight is generated from the same drawing with a different pen width.",
    t_export: "Export",
    export: "Export fonts",
    export_note: "You get .otf and .ttf files for every selected weight, plus a README, in one ZIP.",
    save: "Save project",
    import: "Open project",
    start_over: "Start over",
    t_phone: "Your phone as a tablet",
    phone_note: "Draw on your phone while the letters appear here. Both devices need this page open.",
    phone_off: "Not connected",
    phone_connect: "Pair a phone",
    phone_scan: "Scan this code with your phone camera.",
    phone_or: "Or open this link on your phone:",
    copy: "Copy",
    phone_stop: "Stop pairing",
    snd_on: "Sound on",
    snd_off: "Sound off",
    all_done: "Everything is drawn. Beautiful.",
    saved_local: "Saved on this device",
    foot_tag: "— a font workshop in your browser",
    license: "GPL-3.0",
    guide: "Guide",
    offline_note: "Works offline once loaded",
    steps_label: "Steps",
    st1: "Set",
    st2: "Draw",
    st3: "Font",

    welcome_t: "Make a font from your own hand.",
    welcome_lede: "Draw a few letters, adjust the pen, and leave with a real typeface you can install on your computer.",
    welcome_s1_t: "Pick a letter",
    welcome_s1_b: "Start with A. Or draw only the letters you need.",
    welcome_s2_t: "Draw it",
    welcome_s2_b: "Use a mouse, a finger or a stylus. Three variants per letter are supported.",
    welcome_s3_t: "Export the font",
    welcome_s3_b: "Download .otf and .ttf files, install them, and type in your own hand.",
    welcome_note: "Free, open source and private. Your drawings never leave this device.",
    try_demo: "Try a demo",
    start: "Start drawing",

    preview_title: "Live preview",
    preview_text: "Your text",
    size: "Size",
    preview_hint: "Try all three variants, then export.",
    help_title: "Guide",
    replay_welcome: "Show welcome again",

    export_title: "Export the font",
    export_intro: "Letterloom turns your strokes into filled outlines and writes standard OpenType files. No server is involved.",
    family: "Family",
    weights: "Weights",
    coverage: "Coverage",
    export_hint: "Tip: on iPhone use the Files app to open the ZIP, then install the .otf with a font manager. On desktop, double-click the file.",
    save_project: "Save project (.json)",
    export_go: "Generate fonts",
    close: "Close",

    g_caps: "Uppercase",
    g_lower: "Lowercase",
    g_accents: "Accented letters",
    g_digits: "Digits",
    g_punct: "Punctuation",
    g_extra: "Extras",
    wn_xl: "ExtraLight",
    wn_l: "Light",
    wn_r: "Regular",
    wn_b: "Bold",
    wn_k: "Black",

    name_hint: "Your font will be called “{name}”. Keep it short — it appears in the font menu.",
    saved: "Saved on this device",
    saving: "Saving…",
    savefail: "Could not save locally. Your browser storage may be full.",
    saved_file: "Project downloaded.",
    reset_confirm: "Start over? Your current drawings will be erased.",
    reset_done: "A fresh page. Start with A.",
    demo_confirm: "Load the demo alphabet? It will replace your current drawings.",
    demo_loaded: "Demo alphabet loaded. Draw over it, or clear a letter and make it yours.",
    import_confirm: "Open this project and replace the current drawings?",
    import_ok: "Project opened.",
    import_fail: "This file is not a Letterloom project.",
    export_none: "Select at least one weight.",
    export_empty: "No letters drawn yet. Draw at least one character first.",
    copied: "Copied.",
    copy_fail: "Could not copy. Select the link and copy it manually.",
    settings: "Settings",

    e_preparing: "Preparing…",
    e_drawing: "Building outlines",
    e_writing: "Writing font files",
    e_done: "Fonts ready. The download should start automatically.",
    e_downloaded: "Downloaded {name}",
    e_fail: "Something went wrong while building the font.",
    e_cancelled: "Export cancelled.",
    e_missing_caps: "Some uppercase letters are missing: accented capitals will use their base shape.",
    e_reports: "{n} glyph adjustment(s) were reported.",
    e_zip: "Download ZIP again",
    e_busy: "Working…",
    e_progress: "{p}% — {msg}",

    p_empty: "Draw a letter to see it here.",
    p_missing: "{n} character(s) are not drawn yet.",
    p_stats: "{w} weight · {n} characters drawn",
    p_size: "size",
    p_variant: "Variant {n}",

    phone_wait: "Waiting for your phone…",
    phone_connected: "Phone connected",
    phone_lost: "Phone disconnected",
    phone_err: "Pairing error",
    phone_no_lib: "Pairing library did not load. Check your connection and reload.",
    phone_copied: "Link copied.",
    phone_link_aria: "Pairing link",
    phone_offline: "Pairing needs an internet connection the first time.",

    status_ready: "Ready",
    err_storage: "Local storage is unavailable. Save your project to a file to keep it.",
    confirm_clear: "Clear this glyph? You can still undo.",
    clear_done: "Glyph cleared. Undo is available.",
    name_default: "My Handwriting",
    untitled: "Untitled Type",
    weights_count: "{n} weight(s)",
    coverage_count: "{n} characters",
    export_range: "{a}–{b}",
    demo_name: "Loom Sans",
    json_saved: "Saved {name}",
    welcome_again: "Welcome",

    help_topics: [
      {
        t: "Getting started",
        h: "Three steps, one typeface",
        intro: "Letterloom works like a small print shop: choose a character, draw it, then set the press in motion.",
        steps: [
          ["Pick a character", "The left column lists every character. Start with A, or with the letters in your name. A green pip means the character has at least one drawing."],
          ["Draw it", "Use the large sheet in the middle. Each character can hold three variants, selected with the 1 / 2 / 3 tabs."],
          ["Set the type", "In the right column, choose the pen width, family name and the weights you want. Then export a real .otf and .ttf."]
        ],
        tip: "Nothing is sent anywhere. Your drawings are saved in this browser, and exported on your device."
      },
      {
        t: "Drawing tips",
        h: "How to get a lively alphabet",
        p: [
          "Draw one letter at a time and keep the pen moving. Short, confident strokes look better than slow corrections.",
          "The four coloured guides are your friends: the top line is the ascender, the second is the x-height, the third is the baseline, and the bottom one is the descender. Turn on “Snap to guides” to align the important points.",
          "Use the smoothing slider if your hand shakes. Values between 2 and 5 keep the personality while removing digital jitter.",
          "Lowercase letters do not need to be perfect copies of the uppercase. That is where the character of a typeface lives."
        ],
        tip: "A single dot is a valid stroke. It is useful for the dot of i, j and for punctuation."
      },
      {
        t: "Variants",
        h: "Three versions of each letter",
        p: [
          "Each character has three slots. Use them for an alternate shape — a rounder a, a swashy capital, a different g. They are not required.",
          "In the app, the variant tabs let you switch while drawing. In the exported font, the extra variants are available as the OpenType stylistic sets ss01 and ss02.",
          "The live preview can show each variant before you export, so you can compare them at text size."
        ],
        tip: "A common trick: variant 1 is your normal hand, variant 2 is the same letter drawn a little faster, variant 3 is a deliberate flourish."
      },
      {
        t: "Spacing and weights",
        h: "From a drawing to a typeface",
        p: [
          "Letter spacing adds air after every character. Positive values open the text; negative values tighten it. Start at 0 and adjust while looking at a full line.",
          "Word space changes the width of the space character only, which is useful for handwriting with narrow or wide gaps.",
          "Every weight is generated from the same strokes with a different pen width. The Regular weight uses the stroke weight slider; the other weights scale it up or down.",
          "Because the drawing is re-outlined for each weight, thick weights stay smooth instead of simply getting fatter bitmap edges."
        ],
        tip: "Export only the weights you need. Two weights are usually enough for a personal font."
      },
      {
        t: "Exporting",
        h: "What is inside the ZIP",
        p: [
          "For every selected weight you get two files: an .otf (CFF outlines) and a .ttf (TrueType outlines). Both contain the same design.",
          "A README with installation notes is included. On macOS and Windows, double-click the font file and choose Install. On Linux, copy it to ~/.local/share/fonts and run fc-cache.",
          "Accented letters are composed automatically when the base letter and the accent mark are drawn. If a mark is missing, the accented character falls back to the base shape.",
          "The exporter also embeds the project’s copyright and license strings. Edit them in the project JSON if you need different metadata."
        ],
        tip: "Test the exported font in a real document before sharing it. Some apps cache fonts aggressively; restart the app if a new export does not appear."
      },
      {
        t: "Privacy and offline",
        h: "Your drawings stay yours",
        p: [
          "Letterloom has no account, no server and no analytics. Drawing, previewing and exporting all happen in this tab.",
          "The project is saved in your browser’s local storage after every change. Use “Save project” to keep a permanent .json copy — clearing browser data will remove the local copy.",
          "Once the page has loaded, it can work offline. The service worker caches the app shell; fonts and exports are generated locally.",
          "Opening a project file is safe: data is validated before it replaces your work."
        ],
        tip: "Keep a project file in your cloud drive if you want to continue on another computer."
      },
      {
        t: "Phone as a tablet",
        h: "A bigger sheet in your hand",
        p: [
          "Open the pairing panel and scan the QR code with your phone. The phone opens a simplified drawing sheet connected to this tab.",
          "Draw on the phone with your finger or stylus; the strokes appear here instantly. The desktop keyboard and buttons still work.",
          "Pairing uses a peer-to-peer WebRTC connection through the public PeerJS broker. The drawing data travels directly between your two devices and is not stored.",
          "If pairing is blocked on your network, the rest of Letterloom still works offline."
        ],
        tip: "For the smoothest lines, use a stylus and turn on “Snap to guides”."
      },
      {
        t: "Keyboard and accessibility",
        h: "Shortcuts",
        p: [
          "Left / Right arrows change the selected character when the drawing sheet is not focused on a control.",
          "Ctrl+Z (or ⌘Z) undoes the last stroke or clear action.",
          "Tab moves through the interface. The drawing sheet is a canvas; a keyboard user can still preview and export the font.",
          "The interface follows reduced-motion preferences and works at 200% zoom. Colour is never the only way to read a state; selected tiles also invert."
        ],
        tip: "Every dialog can be closed with Escape, and focus returns to the button that opened it."
      }
    ]
  };

  window.I18N = { en };
})();
