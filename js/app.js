/*!
 * Letterloom — application
 * Copyright (c) 2026 Letterloom contributors · GPL-3.0-or-later
 */
(function () {
  "use strict";

  /* ------------------------------------------------------------------ *
   * Constants
   * ------------------------------------------------------------------ */

  const STORAGE_KEY = "letterloom-project-v1";
  const WELCOME_KEY = "letterloom-welcome-v1";
  const CANVAS = {
    width: 560,
    height: 640,
    baseline: 470,
    capTop: 140,
    xHeight: 300,
    descender: 560,
    accent: 70,
    left: 30,
    right: 530,
    top: 28,
    bottom: 600,
  };
  const CAP_PX = CANVAS.baseline - CANVAS.capTop;
  const GUIDES = [
    { y: 70, key: "gd_accent", color: "red" },
    { y: 140, key: "gd_asc", color: "muted" },
    { y: 300, key: "gd_x", color: "ochre" },
    { y: 470, key: "gd_base", color: "ink" },
    { y: 560, key: "gd_desc", color: "blue" },
  ];

  const GROUPS = [
    {
      key: "g_caps", color: "var(--ink)",
      chars: "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split(""),
    },
    {
      key: "g_lower", color: "var(--ink)",
      chars: "abcdefghijklmnopqrstuvwxyz".split(""),
    },
    {
      key: "g_accents", color: "var(--red)",
      chars: ("ÉÈÀÙÇ´`^¨" +
        "ÁÍÓÚÜÑÂÊÎÔÛÄËÏÖÌÒÝŸ" +
        "éèàùçáíóúüñâêîôûäëïöìòýÿ").split(""),
    },
    {
      key: "g_digits", color: "var(--green)",
      chars: "0123456789".split(""),
    },
    {
      key: "g_punct", color: "var(--ochre)",
      chars: "&@€$%#+−×/*?!;:,.()[]«»\"’-—=_".split(""),
    },
    {
      key: "g_extra", color: "var(--muted-2)",
      chars: "ŒœÆæß¿¡°…~<>|¸".split(""),
    },
  ];

  const ALL_CHARS = [];
  const CHAR_GROUP = new Map();
  for (const g of GROUPS) {
    for (const ch of g.chars) {
      if (!CHAR_GROUP.has(ch)) {
        ALL_CHARS.push(ch);
        CHAR_GROUP.set(ch, g);
      }
    }
  }
  const CHAR_SET = new Set(ALL_CHARS);

  const WEIGHTS = [
    { key: "xl", style: "ExtraLight", wclass: 200, mult: 0.55, nameKey: "wn_xl" },
    { key: "l", style: "Light", wclass: 300, mult: 0.75, nameKey: "wn_l" },
    { key: "r", style: "Regular", wclass: 400, mult: 1, nameKey: "wn_r" },
    { key: "b", style: "Bold", wclass: 700, mult: 1.35, nameKey: "wn_b" },
    { key: "k", style: "Black", wclass: 900, mult: 1.7, nameKey: "wn_k" },
  ];

  /* ------------------------------------------------------------------ *
   * Tiny helpers
   * ------------------------------------------------------------------ */

  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const num = (v, d) => (isFinite(+v) ? +v : d);
  const round1 = (v) => Math.round(v * 10) / 10;
  const signed = (n) => (n > 0 ? "+" + n : String(n));

  function t(key, vars) {
    const dict = (window.I18N && window.I18N.en) || {};
    let s = dict[key];
    if (s === undefined) s = key;
    if (vars) for (const k of Object.keys(vars)) s = s.split("{" + k + "}").join(vars[k]);
    return s;
  }

  function escapeHtml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function slug(s) {
    return String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "letterloom";
  }

  function triggerDownload(blob, name) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1200);
  }

  /* ------------------------------------------------------------------ *
   * State
   * ------------------------------------------------------------------ */

  function defaultState() {
    return {
      format: "letterloom-project/1",
      version: 1,
      canvas: Object.assign({}, CANVAS),
      settings: {
        smooth: 3,
        weight: 15,
        snap: true,
        ghost: true,
        sound: false,
      },
      font: {
        name: "My Handwriting",
        tracking: 0,
        wordSpace: 0,
        on: { xl: false, l: false, r: true, b: true, k: false },
      },
      glyphs: {},
      current: { char: "A", variant: 0 },
    };
  }

  let state = defaultState();
  let history = [];
  let lastFocus = null;
  let openDialogId = null;
  let previewState = { weight: "r", variant: 0, track: 0 };
  let helpIndex = 0;
  let soundCtx = null;
  let saveTimer = null;
  let saveState = "idle";
  let toastTimer = null;
  let exportCancelled = false;
  let exporting = false;
  let lastZip = null;
  let lastZipName = "";
  let pair = null;
  let pairLink = "";
  let pairConnected = false;
  let remoteStroke = null;
  let lastPhoneSeen = 0;
  let phoneWatch = null;
  let broadcastTimer = null;

  /* ------------------------------------------------------------------ *
   * Sound
   * ------------------------------------------------------------------ */

  const Sound = {
    ensure() {
      if (!state.settings.sound) return null;
      if (!soundCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        try { soundCtx = new AC(); } catch (e) { return null; }
      }
      if (soundCtx.state === "suspended") soundCtx.resume().catch(() => {});
      return soundCtx;
    },
    blip(freq, dur, gain, type) {
      const ctx = this.ensure();
      if (!ctx) return;
      try {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = type || "triangle";
        o.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(gain || 0.03, ctx.currentTime + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
        o.connect(g).connect(ctx.destination);
        o.start();
        o.stop(ctx.currentTime + dur + 0.02);
      } catch (e) { /* ignore */ }
    },
    tick() { this.blip(620, 0.03, 0.028, "square"); },
    clack() { this.blip(310, 0.05, 0.035, "triangle"); },
    undo() { this.blip(420, 0.07, 0.03, "sine"); },
    stamp() { this.blip(180, 0.11, 0.04, "triangle"); setTimeout(() => this.blip(270, 0.09, 0.025, "triangle"), 55); },
    pen() { this.blip(760, 0.018, 0.014, "sine"); },
  };

  /* ------------------------------------------------------------------ *
   * Glyph data access
   * ------------------------------------------------------------------ */

  function emptyVariants() {
    return [{ strokes: [], fills: [] }, { strokes: [], fills: [] }, { strokes: [], fills: [] }];
  }

  function getGlyph(ch, create) {
    let g = state.glyphs[ch];
    if (!g && create) {
      g = { variants: emptyVariants() };
      state.glyphs[ch] = g;
    }
    if (g) {
      if (!Array.isArray(g.variants)) g.variants = [];
      while (g.variants.length < 3) g.variants.push({ strokes: [], fills: [] });
      for (const v of g.variants) {
        if (!Array.isArray(v.strokes)) v.strokes = [];
        if (!Array.isArray(v.fills)) v.fills = [];
      }
    }
    return g;
  }

  function variantStrokes(ch, vi) {
    const g = getGlyph(ch);
    const v = g && g.variants[vi];
    return v && Array.isArray(v.strokes) ? v.strokes : [];
  }

  function variantFills(ch, vi) {
    const g = getGlyph(ch);
    const v = g && g.variants[vi];
    return v && Array.isArray(v.fills) ? v.fills : [];
  }

  function filledVariants(ch) {
    const g = getGlyph(ch);
    if (!g) return 0;
    let n = 0;
    for (const v of g.variants) if ((v.strokes && v.strokes.length) || (v.fills && v.fills.length)) n++;
    return n;
  }

  function drawnCount() {
    let n = 0;
    for (const ch of ALL_CHARS) if (filledVariants(ch) > 0) n++;
    return n;
  }

  function currentChar() {
    return state.current.char;
  }
  function currentVariant() {
    return state.current.variant;
  }
  function currentStrokes() {
    return variantStrokes(currentChar(), currentVariant());
  }
  function currentFills() {
    return variantFills(currentChar(), currentVariant());
  }

  /* ------------------------------------------------------------------ *
   * Project normalisation (load / import)
   * ------------------------------------------------------------------ */

  function normalizeLoaded(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const isOurs = /^letterloom/i.test(String(raw.format || ""));
    const isFond = /^(fondfont-projet|ma-typo-projet)/i.test(String(raw.format || ""));
    if (!isOurs && !isFond) return null;

    const out = defaultState();
    const srcSettings = raw.settings && typeof raw.settings === "object" ? raw.settings : {};
    const srcFont = raw.font && typeof raw.font === "object" ? raw.font : {};

    out.settings.smooth = clamp(Math.round(num(srcSettings.smooth, 3)), 0, 10);
    out.settings.weight = clamp(Math.round(num(srcSettings.weightPct != null ? srcSettings.weightPct : srcSettings.weight, 15)), 6, 24);
    out.settings.snap = srcSettings.snap !== false;
    out.settings.ghost = srcSettings.ghost !== false;
    out.settings.sound = !!srcSettings.sound;

    out.font.name = typeof srcFont.name === "string" ? srcFont.name.slice(0, 40) : out.font.name;
    out.font.tracking = clamp(Math.round(num(srcFont.tracking, 0)), -40, 80);
    out.font.wordSpace = clamp(Math.round(num(srcFont.wordSpace, 0)), -100, 100);

    const on = { xl: false, l: false, r: false, b: false, k: false };
    if (isFond && Array.isArray(srcFont.weights)) {
      for (const w of srcFont.weights) if (w && on[w.key] !== undefined) on[w.key] = true;
    } else if (srcFont.on && typeof srcFont.on === "object") {
      for (const k of Object.keys(on)) if (k in srcFont.on) on[k] = !!srcFont.on[k];
    } else if (Array.isArray(srcFont.weights)) {
      for (const w of srcFont.weights) if (w && on[w.key] !== undefined) on[w.key] = true;
    }
    if (!on.xl && !on.l && !on.r && !on.b && !on.k) { on.r = true; on.b = true; }
    out.font.on = on;

    const glyphs = raw.glyphs && typeof raw.glyphs === "object" ? raw.glyphs : {};
    for (const ch of Object.keys(glyphs)) {
      if (!CHAR_SET.has(ch)) continue;
      const g = glyphs[ch];
      if (!g || typeof g !== "object") continue;
      const variants = Array.isArray(g.variants) ? g.variants : [];
      const built = emptyVariants();
      for (let vi = 0; vi < Math.min(3, variants.length); vi++) {
        const src = variants[vi];
        const strokes = src && Array.isArray(src.strokes) ? src.strokes : [];
        for (const s of strokes.slice(0, 400)) {
          if (!Array.isArray(s) || !s.length) continue;
          const pts = [];
          for (const p of s.slice(0, 20000)) {
            if (!Array.isArray(p) || p.length < 2) continue;
            const x = num(p[0], NaN), y = num(p[1], NaN);
            if (!isFinite(x) || !isFinite(y) || Math.abs(x) > 5000 || Math.abs(y) > 5000) continue;
            pts.push([round1(x), round1(y)]);
          }
          if (pts.length) built[vi].strokes.push(pts);
        }
        const fills = src && Array.isArray(src.fills) ? src.fills : [];
        for (const c of fills.slice(0, 80)) {
          if (!Array.isArray(c) || c.length < 3) continue;
          const pts = [];
          for (const p of c.slice(0, 20000)) {
            if (!Array.isArray(p) || p.length < 2) continue;
            const x = num(p[0], NaN), y = num(p[1], NaN);
            if (!isFinite(x) || !isFinite(y) || Math.abs(x) > 5000 || Math.abs(y) > 5000) continue;
            pts.push([round1(x), round1(y)]);
          }
          if (pts.length >= 3) built[vi].fills.push(pts);
        }
      }
      if (built.some((v) => v.strokes.length || v.fills.length)) out.glyphs[ch] = { variants: built };
    }

    if (!Object.keys(out.glyphs).length) return null;
    return out;
  }

  function serialize() {
    const proj = {
      format: "letterloom-project/1",
      version: 1,
      savedAt: new Date().toISOString(),
      canvas: Object.assign({}, state.canvas),
      settings: {
        smooth: state.settings.smooth,
        weight: state.settings.weight,
        snap: state.settings.snap,
        ghost: state.settings.ghost,
        sound: state.settings.sound,
      },
      font: {
        name: state.font.name || "Untitled Type",
        tracking: state.font.tracking,
        wordSpace: state.font.wordSpace,
        on: Object.assign({}, state.font.on),
        weights: selectedWeights().map((w) => ({ key: w.key, style: w.style, wclass: w.wclass, pct: w.pct })),
      },
      glyphs: {},
    };
    for (const ch of ALL_CHARS) {
      const g = getGlyph(ch);
      if (!g) continue;
      const variants = g.variants.slice(0, 3).map((v) => ({
        strokes: (v.strokes || []).map((s) => s.map((p) => [round1(p[0]), round1(p[1])])),
        fills: (v.fills || []).map((c) => c.map((p) => [round1(p[0]), round1(p[1])])),
      }));
      if (variants.some((v) => v.strokes.length || v.fills.length)) proj.glyphs[ch] = { variants };
    }
    for (const ch of Object.keys(state.glyphs)) {
      if (CHAR_SET.has(ch) || !state.glyphs[ch]) continue;
      const g = state.glyphs[ch];
      const variants = (g.variants || []).slice(0, 3).map((v) => ({
        strokes: (v.strokes || []).map((s) => s.map((p) => [round1(p[0]), round1(p[1])])),
        fills: (v.fills || []).map((c) => c.map((p) => [round1(p[0]), round1(p[1])])),
      }));
      if (variants.some((v) => v.strokes.length || v.fills.length)) proj.glyphs[ch] = { variants };
    }
    return proj;
  }

  function selectedWeights() {
    return WEIGHTS.filter((w) => state.font.on[w.key]).map((w) => ({
      key: w.key,
      style: w.style,
      wclass: w.wclass,
      mult: w.mult,
      pct: Math.max(2, Math.round(state.settings.weight * w.mult)),
    }));
  }

  /* ------------------------------------------------------------------ *
   * Persistence
   * ------------------------------------------------------------------ */

  function queueSave() {
    setSaveState("saving");
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 650);
  }

  function saveNow() {
    clearTimeout(saveTimer);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(serialize()));
      setSaveState("saved");
    } catch (e) {
      setSaveState("error", t("savefail"));
    }
  }

  function setSaveState(mode, message) {
    const box = document.querySelector(".save-state");
    const text = $("statusText");
    if (!box || !text) return;
    box.classList.toggle("saving", mode === "saving");
    box.classList.toggle("error", mode === "error");
    text.textContent = message || (mode === "saving" ? t("saving") : t("saved"));
    saveState = mode;
  }

  function loadLocal() {
    let raw = null;
    try {
      const str = localStorage.getItem(STORAGE_KEY);
      if (!str) return false;
      raw = JSON.parse(str);
    } catch (e) {
      return false;
    }
    const loaded = normalizeLoaded(raw);
    if (!loaded) return false;
    state = loaded;
    state.current = { char: "A", variant: 0 };
    return true;
  }

  /* ------------------------------------------------------------------ *
   * UI: strings
   * ------------------------------------------------------------------ */

  function applyLanguage() {
    document.documentElement.lang = "en";
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      el.textContent = t(key);
    });
    document.querySelectorAll("[data-i18n-ph]").forEach((el) => {
      el.setAttribute("placeholder", t(el.getAttribute("data-i18n-ph")));
    });
    document.querySelectorAll("[data-i18n-aria]").forEach((el) => {
      el.setAttribute("aria-label", t(el.getAttribute("data-i18n-aria")));
    });
    document.querySelectorAll("[data-i18n-title]").forEach((el) => {
      el.setAttribute("title", t(el.getAttribute("data-i18n-title")));
    });

    renderWeightList();
    renderGlyphList();
    renderVariantTabs();
    updateNameNote();
    updateExportSummary();
    if (!$("dlgHelp").hidden) renderHelp(helpIndex);
    if (!$("dlgPreview").hidden) { fillPreviewControls(); renderPreview(); }
    if (pairConnected) $("phoneState").textContent = t("phone_connected");
    else if ($("phoneBox").hidden === false) $("phoneState").textContent = t("phone_wait");
    else $("phoneState").textContent = t("phone_off");
  }

  /* ------------------------------------------------------------------ *
   * UI: glyph list
   * ------------------------------------------------------------------ */

  let listFilter = "all";

  function renderGlyphList() {
    const host = $("glyphList");
    if (!host) return;
    const scrollTop = host.scrollTop;
    host.textContent = "";
    let visible = 0;

    for (const group of GROUPS) {
      const chars = group.chars.filter((ch) => listFilter === "all" || filledVariants(ch) === 0);
      if (!chars.length) continue;
      visible += chars.length;

      const sec = document.createElement("section");
      sec.className = "glyph-group";
      sec.style.setProperty("--gc", group.color);

      const head = document.createElement("div");
      head.className = "glyph-group-head";
      const dot = document.createElement("i");
      const h3 = document.createElement("h3");
      h3.textContent = t(group.key);
      const line = document.createElement("span");
      line.className = "line";
      const cnt = document.createElement("span");
      cnt.className = "cnt mono";
      let done = 0;
      for (const ch of group.chars) if (filledVariants(ch) > 0) done++;
      cnt.textContent = done + " / " + group.chars.length;
      head.append(dot, h3, line, cnt);

      const grid = document.createElement("div");
      grid.className = "tiles";
      for (const ch of chars) {
        const n = filledVariants(ch);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "tile" + (ch === currentChar() ? " sel" : "") + (n ? "" : " todo");
        btn.textContent = ch;
        const label = n ? ch : ch + " (" + t("todo").toLowerCase() + ")";
        btn.setAttribute("aria-label", label);
        btn.title = label;
        btn.addEventListener("click", () => {
          selectChar(ch, 0);
          if (isCompact()) goStep(2);
        });
        const pips = document.createElement("span");
        pips.className = "pips";
        const g = getGlyph(ch);
        for (let i = 0; i < 3; i++) {
          const pip = document.createElement("i");
          pip.className = "pip" + (g && g.variants[i] && ((g.variants[i].strokes && g.variants[i].strokes.length) || (g.variants[i].fills && g.variants[i].fills.length)) ? " f" : "");
          pips.appendChild(pip);
        }
        btn.appendChild(pips);
        grid.appendChild(btn);
      }

      sec.append(head, grid);
      host.appendChild(sec);
    }

    if (!visible) {
      const p = document.createElement("p");
      p.className = "glyph-note";
      p.textContent = t("all_done");
      host.appendChild(p);
    }

    host.scrollTop = scrollTop;
    updateCounts();
  }

  function updateCounts() {
    const n = drawnCount();
    $("progN").textContent = n + " / " + ALL_CHARS.length;
    $("barFill").style.width = (100 * n) / ALL_CHARS.length + "%";
    $("barWrap").setAttribute("aria-label", n + " / " + ALL_CHARS.length + " " + t("progl"));
    $("progPct").textContent = Math.round((100 * n) / ALL_CHARS.length) + "%";
    $("setCount").textContent = n + " / " + ALL_CHARS.length;
    $("filterAll").setAttribute("aria-pressed", String(listFilter === "all"));
    $("filterTodo").setAttribute("aria-pressed", String(listFilter === "todo"));
    $("filterAll").textContent = t("all") + " · " + ALL_CHARS.length;
    $("filterTodo").textContent = t("todo") + " · " + (ALL_CHARS.length - n);
  }

  /* ------------------------------------------------------------------ *
   * UI: variants & selection
   * ------------------------------------------------------------------ */

  function renderVariantTabs() {
    const host = $("variantTabs");
    if (!host) return;
    host.textContent = "";
    const g = getGlyph(currentChar());
    for (let i = 0; i < 3; i++) {
      const filled = g && g.variants[i] && ((g.variants[i].strokes && g.variants[i].strokes.length) || (g.variants[i].fills && g.variants[i].fills.length));
      const b = document.createElement("button");
      b.type = "button";
      b.className = "variant-tab" + (i === currentVariant() ? "" : " empty");
      b.textContent = String(i + 1);
      b.setAttribute("aria-pressed", String(i === currentVariant()));
      b.setAttribute("aria-label", t("p_variant", { n: i + 1 }) + (filled ? "" : " (" + t("todo").toLowerCase() + ")"));
      b.title = t("p_variant", { n: i + 1 });
      b.addEventListener("click", () => selectVariant(i));
      host.appendChild(b);
    }
  }

  function selectVariant(i) {
    state.current.variant = clamp(i, 0, 2);
    Sound.tick();
    renderVariantTabs();
    updateCharDisplay();
    drawScene();
    broadcastState();
    queueSave();
  }

  function selectChar(ch, variant, silent) {
    if (!CHAR_SET.has(ch)) return;
    state.current.char = ch;
    state.current.variant = clamp(variant || 0, 0, 2);
    if (!silent) Sound.clack();
    renderGlyphList();
    renderVariantTabs();
    updateCharDisplay();
    drawScene();
    broadcastState();
    queueSave();
    const tile = $("glyphList").querySelector(".tile.sel");
    if (tile && tile.scrollIntoView) tile.scrollIntoView({ block: "nearest" });
  }

  function updateCharDisplay() {
    const ch = currentChar();
    $("curChar").textContent = ch;
    $("curVar").textContent = String(currentVariant() + 1);
    $("curChar").setAttribute("aria-label", ch);
  }

  function stepChar(delta) {
    const i = ALL_CHARS.indexOf(currentChar());
    if (i < 0) return;
    const next = (i + delta + ALL_CHARS.length) % ALL_CHARS.length;
    selectChar(ALL_CHARS[next], 0, true);
  }

  /* ------------------------------------------------------------------ *
   * Canvas drawing
   * ------------------------------------------------------------------ */

  const canvas = $("draw");
  const ctx = canvas ? canvas.getContext("2d") : null;
  let canvasScale = 2;
  let drawQueued = false;
  let liveStroke = null;

  function sizeCanvas() {
    if (!canvas) return;
    const dpr = Math.max(2, Math.min(3, window.devicePixelRatio || 1));
    canvasScale = dpr;
    canvas.width = Math.round(CANVAS.width * dpr);
    canvas.height = Math.round(CANVAS.height * dpr);
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawScene();
  }

  function smoothPts(points) {
    if (!window.FontForge || !window.FontForge._internal) return points;
    try { return window.FontForge._internal.smoothStroke(points, state.settings.smooth); }
    catch (e) { return points; }
  }

  function strokePath(points, dx, dy, close) {
    const pts = points.map((p) => [p[0] + (dx || 0), p[1] + (dy || 0)]);
    if (!pts.length) return "";
    if (pts.length === 1) {
      return "M" + round1(pts[0][0]) + " " + round1(pts[0][1]) + "h0.01";
    }
    let d = "M" + round1(pts[0][0]) + " " + round1(pts[0][1]);
    if (pts.length === 2) return d + "L" + round1(pts[1][0]) + " " + round1(pts[1][1]);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2;
      const my = (pts[i][1] + pts[i + 1][1]) / 2;
      d += "Q" + round1(pts[i][0]) + " " + round1(pts[i][1]) + " " + round1(mx) + " " + round1(my);
    }
    const last = pts[pts.length - 1];
    d += "L" + round1(last[0]) + " " + round1(last[1]);
    if (close) d += "Z";
    return d;
  }

  function fillPath(points, dx, dy) {
    if (!points || points.length < 3) return "";
    let d = "M" + round1(points[0][0] + (dx || 0)) + " " + round1(points[0][1] + (dy || 0));
    for (let i = 1; i < points.length; i++) {
      d += "L" + round1(points[i][0] + (dx || 0)) + " " + round1(points[i][1] + (dy || 0));
    }
    return d + "Z";
  }

  function paintStrokes(pointsList, brush, color, alpha) {
    if (!ctx) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.lineWidth = brush;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const raw of pointsList) {
      if (!raw || !raw.length) continue;
      const pts = smoothPts(raw);
      if (pts.length === 1) {
        ctx.beginPath();
        ctx.arc(pts[0][0], pts[0][1], brush / 2, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i][0] + pts[i + 1][0]) / 2;
        const my = (pts[i][1] + pts[i + 1][1]) / 2;
        ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last[0], last[1]);
      ctx.stroke();
    }
    ctx.restore();
  }

  function paintFills(contours, color, alpha) {
    if (!ctx || !contours || !contours.length) return;
    ctx.save();
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.beginPath();
    for (const c of contours) {
      if (!c || c.length < 3) continue;
      ctx.moveTo(c[0][0], c[0][1]);
      for (let i = 1; i < c.length; i++) ctx.lineTo(c[i][0], c[i][1]);
      ctx.closePath();
    }
    ctx.fill("evenodd");
    ctx.restore();
  }

  function drawScene() {
    if (!ctx) return;
    if (drawQueued) {
      requestAnimationFrame(() => { drawQueued = false; paintScene(); });
    } else {
      paintScene();
    }
  }

  function paintScene() {
    if (!ctx) return;
    const styles = getComputedStyle(document.documentElement);
    const ink = styles.getPropertyValue("--ink").trim() || "#1b1a15";
    const muted = styles.getPropertyValue("--muted").trim() || "#746e60";
    const red = styles.getPropertyValue("--red").trim() || "#d2472c";
    const green = styles.getPropertyValue("--green").trim() || "#2f6b4f";
    const ochre = styles.getPropertyValue("--ochre").trim() || "#a97a20";
    const blue = styles.getPropertyValue("--blue").trim() || "#31528e";
    const paper = styles.getPropertyValue("--white").trim() || "#fffdf7";

    ctx.save();
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);

    // very light drawing grid
    ctx.strokeStyle = "rgba(15,23,42,.05)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 80; x < CANVAS.right; x += 20) {
      ctx.moveTo(x + 0.5, CANVAS.top);
      ctx.lineTo(x + 0.5, CANVAS.bottom);
    }
    for (let y = 70; y < CANVAS.bottom; y += 20) {
      ctx.moveTo(CANVAS.left, y + 0.5);
      ctx.lineTo(CANVAS.right, y + 0.5);
    }
    ctx.stroke();

    // ruler ticks
    ctx.strokeStyle = "rgba(15,23,42,.38)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = CANVAS.left; x <= CANVAS.right; x += 10) {
      const len = (x - CANVAS.left) % 100 === 0 ? 8 : (x - CANVAS.left) % 50 === 0 ? 5 : 3;
      ctx.moveTo(x + 0.5, CANVAS.top - 1);
      ctx.lineTo(x + 0.5, CANVAS.top - 1 - len);
    }
    for (let y = CANVAS.top; y <= CANVAS.bottom; y += 10) {
      const len = (y - CANVAS.top) % 100 === 0 ? 8 : (y - CANVAS.top) % 50 === 0 ? 5 : 3;
      ctx.moveTo(CANVAS.left - 1, y + 0.5);
      ctx.lineTo(CANVAS.left - 1 - len, y + 0.5);
    }
    ctx.stroke();

    // border of the drawing field
    ctx.strokeStyle = "rgba(15,23,42,.45)";
    ctx.lineWidth = 1;
    ctx.strokeRect(CANVAS.left + 0.5, CANVAS.top + 0.5, CANVAS.right - CANVAS.left, CANVAS.bottom - CANVAS.top);

    // centre line
    ctx.save();
    ctx.setLineDash([2, 6]);
    ctx.strokeStyle = "rgba(15,23,42,.16)";
    ctx.beginPath();
    ctx.moveTo(280.5, CANVAS.top);
    ctx.lineTo(280.5, CANVAS.bottom);
    ctx.stroke();
    ctx.restore();

    // guide lines + labels
    ctx.font = '8px ui-monospace, Consolas, monospace';
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    for (const g of GUIDES) {
      const color = g.color === "red" ? red : g.color === "green" ? green : g.color === "ochre" ? ochre : g.color === "blue" ? blue : g.color === "muted" ? muted : ink;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.globalAlpha = g.y === CANVAS.baseline ? 0.9 : 0.42;
      ctx.lineWidth = g.y === CANVAS.baseline ? 1.4 : 1;
      ctx.setLineDash(g.y === CANVAS.baseline ? [] : [6, 5]);
      ctx.beginPath();
      ctx.moveTo(CANVAS.left, g.y + 0.5);
      ctx.lineTo(CANVAS.right, g.y + 0.5);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.9;
      ctx.fillText(g.label || "", 8, g.y + 3);
    }
    ctx.globalAlpha = 1;

    const brush = (state.settings.weight / 100) * CAP_PX;

    // ghost: the previous variant
    const vi = currentVariant();
    const ghostIndex = vi > 0 ? vi - 1 : 1;
    const ghost = variantStrokes(currentChar(), ghostIndex);
    const ghostFills = variantFills(currentChar(), ghostIndex);
    if (state.settings.ghost && (ghost.length || ghostFills.length)) {
      if (ghostFills.length) paintFills(ghostFills, muted, 0.18);
      if (ghost.length) paintStrokes(ghost, Math.max(2, brush * 0.6), muted, 0.22);
    }

    // committed shapes
    const fills = currentFills();
    if (fills.length) paintFills(fills, ink, 1);
    paintStrokes(currentStrokes(), brush, ink, 1);

    // live local or remote stroke
    const live = liveStroke || remoteStroke;
    if (live && live.length) paintStrokes([live], brush, ink, 0.92);

    ctx.restore();
  }

  // Fill the guide labels from i18n once per language change.
  function updateGuideLabels() {
    const labels = {
      gd_accent: "acc",
      gd_asc: "asc",
      gd_x: "x",
      gd_base: "base",
      gd_desc: "desc",
    };
    for (const g of GUIDES) g.label = labels[g.key] || "";
  }

  function canvasPoint(evt) {
    const rect = canvas.getBoundingClientRect();
    let x = ((evt.clientX - rect.left) / rect.width) * CANVAS.width;
    let y = ((evt.clientY - rect.top) / rect.height) * CANVAS.height;
    x = clamp(x, CANVAS.left, CANVAS.right);
    y = clamp(y, CANVAS.top, CANVAS.bottom);
    return snapPoint([x, y]);
  }

  function snapPoint(p) {
    if (!state.settings.snap) return p;
    let best = null;
    for (const g of GUIDES) {
      const d = Math.abs(p[1] - g.y);
      if (d <= 7 && (best === null || d < Math.abs(p[1] - best))) best = g.y;
    }
    if (best !== null) p[1] = best;
    if (Math.abs(p[0] - 280) <= 4) p[0] = 280;
    return p;
  }

  let drawing = false;
  let pendingFrame = false;

  if (canvas) {
    canvas.addEventListener("pointerdown", (evt) => {
      if (evt.pointerType === "mouse" && evt.button !== 0) return;
      evt.preventDefault();
      try { canvas.setPointerCapture(evt.pointerId); } catch (e) { /* ignore */ }
      drawing = true;
      const p = canvasPoint(evt);
      liveStroke = [p];
      hideHint();
      Sound.pen();
      paintScene();
    });

    canvas.addEventListener("pointermove", (evt) => {
      if (!drawing || !liveStroke) return;
      evt.preventDefault();
      const p = canvasPoint(evt);
      const last = liveStroke[liveStroke.length - 1];
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 1.2) return;
      liveStroke.push(p);
      if (!pendingFrame) {
        pendingFrame = true;
        requestAnimationFrame(() => { pendingFrame = false; paintScene(); });
      }
    });

    const finish = (evt) => {
      if (!drawing) return;
      drawing = false;
      if (evt && evt.pointerId != null) {
        try { canvas.releasePointerCapture(evt.pointerId); } catch (e) { /* ignore */ }
      }
      if (liveStroke) {
        commitStroke(liveStroke, true);
        liveStroke = null;
      }
      paintScene();
    };
    canvas.addEventListener("pointerup", finish);
    canvas.addEventListener("pointercancel", finish);
  }

  function commitStroke(stroke, local) {
    if (!stroke || !stroke.length) return;
    const ch = currentChar();
    const vi = currentVariant();
    const g = getGlyph(ch, true);
    const clean = stroke.map((p) => [round1(p[0]), round1(p[1])]);
    if (clean.length === 1) clean.push([round1(clean[0][0] + 0.1), round1(clean[0][1])]);
    g.variants[vi].strokes.push(clean);
    history.push({ type: "stroke", char: ch, vi });
    if (history.length > 120) history.shift();
    if (local) Sound.tick();
    hideHint();
    renderGlyphList();
    renderVariantTabs();
    updateCounts();
    queueSave();
    broadcastState();
  }

  function hideHint() {
    const hint = $("stageHint");
    if (hint) hint.classList.add("hide");
  }

  function undo() {
    if (!history.length) {
      // fall back to removing the last stroke from the current variant
      const strokes = currentStrokes();
      if (!strokes.length) return;
      strokes.pop();
      afterUndo();
      return;
    }
    const action = history.pop();
    if (action.type === "stroke") {
      const variants = getGlyph(action.char);
      const v = variants && variants.variants[action.vi];
      if (v && v.strokes.length) v.strokes.pop();
      selectChar(action.char, action.vi, true);
    } else if (action.type === "clear") {
      const g = getGlyph(action.char, true);
      g.variants[action.vi].strokes = action.strokes;
      g.variants[action.vi].fills = action.fills || [];
      selectChar(action.char, action.vi, true);
    } else if (action.type === "replace") {
      for (const item of action.items) {
        const g = getGlyph(item.char, true);
        g.variants[item.vi].strokes = item.before.strokes || [];
        g.variants[item.vi].fills = item.before.fills || [];
      }
      if (action.items.length) selectChar(action.items[0].char, action.items[0].vi, true);
    }
    Sound.undo();
    afterUndo();
  }

  function afterUndo() {
    renderGlyphList();
    renderVariantTabs();
    updateCounts();
    drawScene();
    queueSave();
    broadcastState();
  }

  function clearGlyph(ask) {
    const strokes = currentStrokes();
    const fills = currentFills();
    if (!strokes.length && !fills.length) return;
    if (ask && !window.confirm(t("confirm_clear"))) return;
    const ch = currentChar();
    const vi = currentVariant();
    const g = getGlyph(ch, true);
    history.push({
      type: "clear",
      char: ch,
      vi,
      strokes: strokes.map((s) => s.map((p) => [p[0], p[1]])),
      fills: fills.map((c) => c.map((p) => [p[0], p[1]])),
    });
    g.variants[vi].strokes = [];
    g.variants[vi].fills = [];
    Sound.undo();
    afterUndo();
    toast(t("clear_done"));
  }

  /* ------------------------------------------------------------------ *
   * Keyboard
   * ------------------------------------------------------------------ */

  document.addEventListener("keydown", (evt) => {
    const el = evt.target;
    const typing = el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);

    if (evt.key === "Escape") {
      if (openDialogId) { evt.preventDefault(); closeDialog(); }
      return;
    }

    if (!openDialogId && !typing && (evt.ctrlKey || evt.metaKey) && !evt.shiftKey && (evt.key === "z" || evt.key === "Z")) {
      evt.preventDefault();
      undo();
      return;
    }

    if (!openDialogId && !typing && !evt.ctrlKey && !evt.metaKey && !evt.altKey && !evt.shiftKey && !drawing) {
      if (evt.key === "ArrowLeft") { evt.preventDefault(); stepChar(-1); }
      else if (evt.key === "ArrowRight") { evt.preventDefault(); stepChar(1); }
    }
  });

  /* ------------------------------------------------------------------ *
   * Settings
   * ------------------------------------------------------------------ */

  function syncSettingsUI() {
    $("smoothRange").value = state.settings.smooth;
    $("smoothVal").textContent = String(state.settings.smooth);
    $("weightRange").value = state.settings.weight;
    $("weightVal").textContent = state.settings.weight + " %";
    $("snapChk").checked = !!state.settings.snap;
    $("ghostChk").checked = !!state.settings.ghost;
    $("fontName").value = state.font.name || "";
    $("trackRange").value = state.font.tracking;
    $("trackVal").textContent = signed(state.font.tracking);
    $("spaceRange").value = state.font.wordSpace;
    $("spaceVal").textContent = signed(state.font.wordSpace);
    $("soundBtn").setAttribute("aria-pressed", String(!!state.settings.sound));
    $("soundBtn").setAttribute("aria-label", t(state.settings.sound ? "snd_on" : "snd_off"));
    const waves = $("soundBtn").querySelectorAll(".wave");
    waves.forEach((w) => { w.style.display = state.settings.sound ? "" : "none"; });
    updateNameNote();
  }

  function updateNameNote() {
    const name = ($("fontName").value || "").trim() || t("untitled");
    $("nameNote").textContent = t("name_hint", { name });
  }

  function renderWeightList() {
    const host = $("weightList");
    if (!host) return;
    host.textContent = "";
    for (const w of WEIGHTS) {
      const on = !!state.font.on[w.key];
      const pct = Math.max(2, Math.round(state.settings.weight * w.mult));
      const label = document.createElement("label");
      label.className = "weight-row" + (on ? " on" : "");
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = on;
      cb.setAttribute("aria-label", t(w.nameKey));
      cb.addEventListener("change", () => {
        state.font.on[w.key] = cb.checked;
        Sound.tick();
        renderWeightList();
        updateExportSummary();
        queueSave();
      });
      const nm = document.createElement("span");
      nm.className = "nm";
      nm.textContent = t(w.nameKey);
      const pctEl = document.createElement("span");
      pctEl.className = "pct";
      pctEl.textContent = pct + " %";
      label.append(cb, nm, pctEl);
      host.appendChild(label);
    }
  }

  function bindSettings() {
    $("smoothRange").addEventListener("input", () => {
      state.settings.smooth = +$("smoothRange").value;
      $("smoothVal").textContent = String(state.settings.smooth);
      drawScene();
      if (!$("dlgPreview").hidden) renderPreview();
      queueSave();
    });
    $("weightRange").addEventListener("input", () => {
      state.settings.weight = +$("weightRange").value;
      $("weightVal").textContent = state.settings.weight + " %";
      renderWeightList();
      drawScene();
      queueSave();
    });
    $("snapChk").addEventListener("change", () => {
      state.settings.snap = $("snapChk").checked;
      Sound.tick();
      queueSave();
    });
    $("ghostChk").addEventListener("change", () => {
      state.settings.ghost = $("ghostChk").checked;
      Sound.tick();
      drawScene();
      queueSave();
    });
    $("fontName").addEventListener("input", () => {
      state.font.name = $("fontName").value.slice(0, 40);
      updateNameNote();
      updateExportSummary();
      queueSave();
    });
    $("trackRange").addEventListener("input", () => {
      state.font.tracking = +$("trackRange").value;
      $("trackVal").textContent = signed(state.font.tracking);
      if (!$("dlgPreview").hidden) renderPreview();
      queueSave();
    });
    $("spaceRange").addEventListener("input", () => {
      state.font.wordSpace = +$("spaceRange").value;
      $("spaceVal").textContent = signed(state.font.wordSpace);
      if (!$("dlgPreview").hidden) renderPreview();
      queueSave();
    });
    $("resetSpacing").addEventListener("click", () => {
      state.font.tracking = 0;
      state.font.wordSpace = 0;
      Sound.tick();
      syncSettingsUI();
      if (!$("dlgPreview").hidden) renderPreview();
      queueSave();
    });
    $("soundBtn").addEventListener("click", () => {
      state.settings.sound = !state.settings.sound;
      syncSettingsUI();
      if (state.settings.sound) Sound.tick();
      queueSave();
    });
  }

  /* ------------------------------------------------------------------ *
   * Live preview
   * ------------------------------------------------------------------ */

  function hasVariantContent(v) {
    return !!v && ((v.strokes && v.strokes.length) || (v.fills && v.fills.length));
  }

  function contentBounds(strokes, fills) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const add = (p) => {
      if (p[0] < minX) minX = p[0];
      if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1];
      if (p[1] > maxY) maxY = p[1];
    };
    for (const s of strokes || []) for (const p of s) add(p);
    for (const c of fills || []) for (const p of c) add(p);
    if (!isFinite(minX)) return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
    return { minX, minY, maxX, maxY };
  }

  function resolvePreviewGlyph(ch, vi) {
    const own = getGlyph(ch);
    if (own && hasVariantContent(own.variants[vi])) {
      return { strokes: own.variants[vi].strokes || [], fills: own.variants[vi].fills || [] };
    }
    if (own && hasVariantContent(own.variants[0])) {
      return { strokes: own.variants[0].strokes || [], fills: own.variants[0].fills || [] };
    }
    if (ch === " ") return { space: true };

    const comp = window.FontForge && window.FontForge._internal && window.FontForge._internal.ACCENT_COMPOSITES;
    const map = comp && comp[ch];
    if (map) {
      const baseG = getGlyph(map[0]);
      const markG = getGlyph(map[1]);
      const base = baseG && (hasVariantContent(baseG.variants[vi]) ? baseG.variants[vi] : baseG.variants[0]);
      const mark = markG && (hasVariantContent(markG.variants[vi]) ? markG.variants[vi] : markG.variants[0]);
      if (base && hasVariantContent(base)) {
        let baseStrokes = base.strokes || [];
        const baseFills = base.fills || [];
        if (map[0] === "i" || map[0] === "j") {
          const stripped = baseStrokes.filter((s) => {
            const sb = contentBounds([s], []);
            return !(sb.minY < CANVAS.xHeight && sb.maxX - sb.minX < 60 && sb.maxY - sb.minY < 60);
          });
          if (stripped.length) baseStrokes = stripped;
        }
        if (mark && hasVariantContent(mark)) {
          const bb = contentBounds(baseStrokes, baseFills);
          const mb = contentBounds(mark.strokes || [], mark.fills || []);
          const dx = (bb.minX + bb.maxX) / 2 - (mb.minX + mb.maxX) / 2;
          const dy = bb.minY - 26 - mb.maxY;
          return {
            strokes: baseStrokes.concat((mark.strokes || []).map((s) => s.map((p) => [p[0] + dx, p[1] + dy]))),
            fills: baseFills.concat((mark.fills || []).map((c) => c.map((p) => [p[0] + dx, p[1] + dy]))),
          };
        }
        return { strokes: baseStrokes, fills: baseFills };
      }
    }
    return null;
  }

  function strokesBounds(strokes) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const s of strokes) for (const p of s) {
      if (p[0] < minX) minX = p[0];
      if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1];
      if (p[1] > maxY) maxY = p[1];
    }
    if (!isFinite(minX)) return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
    return { minX, minY, maxX, maxY };
  }

  function wrapText(text, maxChars) {
    const lines = [];
    for (const rawLine of String(text).split(/\n+/)) {
      let line = "";
      for (const word of rawLine.split(/\s+/)) {
        if (!word) continue;
        if (line && (line + " " + word).length > maxChars) {
          lines.push(line);
          line = word;
        } else {
          line = line ? line + " " + word : word;
        }
      }
      if (line) lines.push(line);
    }
    return lines.length ? lines : [""];
  }

  function buildSpecimenLine(text, opts) {
    const weight = WEIGHTS.find((w) => w.key === opts.weight) || WEIGHTS[2];
    const pct = Math.max(2, Math.round(state.settings.weight * weight.mult));
    const brush = (pct / 100) * CAP_PX;
    const trackingFont = num(opts.track, state.font.tracking);
    const unit = CAP_PX / 700; // font units -> canvas units
    const tracking = trackingFont * unit;
    const variant = clamp(opts.variant || 0, 0, 2);
    const bearing = 48 * unit;
    const spaceAdvance = (300 + state.font.wordSpace) * unit;
    let cursor = 0;
    let missing = 0;
    let count = 0;
    const paths = [];

    const chars = Array.from(String(text));
    for (const ch of chars) {
      if (ch === "\u00A0") { cursor += spaceAdvance; continue; }
      if (ch === " ") { cursor += spaceAdvance; continue; }
      const g = resolvePreviewGlyph(ch, variant);
      const gs = (g && g.strokes) || [];
      const gf = (g && g.fills) || [];
      if (!gs.length && !gf.length) { missing++; cursor += spaceAdvance; continue; }
      const b = contentBounds(gs, gf);
      const pad = gs.length ? brush / 2 : 0;
      const inkMin = b.minX - pad;
      const inkMax = b.maxX + pad;
      const width = inkMax - inkMin;
      const shift = cursor + bearing - inkMin;
      if (gf.length) {
        const fd = gf.map((c) => fillPath(c, shift, 0)).join("");
        paths.push('<path d="' + fd + '" fill="currentColor" fill-rule="evenodd" stroke="none"/>');
      }
      if (gs.length) {
        const d = gs.map((s) => strokePath(s, shift, 0)).join("");
        paths.push('<path d="' + d + '" fill="none"/>');
      }
      cursor = cursor + bearing + width + bearing + tracking;
      count++;
    }

    const w = Math.max(300, Math.ceil(cursor + 30));
    const brushRounded = Math.max(2, Math.round(brush * 10) / 10);
    const svg = '<svg viewBox="0 70 ' + w + ' 540" width="' + w + '" height="540" role="img" aria-label="' +
      escapeHtml(text) + '" fill="none" stroke="currentColor" stroke-width="' + brushRounded +
      '" stroke-linecap="round" stroke-linejoin="round" style="height:' + Math.round(opts.size * 1.55) +
      'px;width:auto;max-width:100%">' + paths.join("") + "</svg>";
    return { svg, missing, count, width: w };
  }

  function renderPreview() {
    const body = $("previewBody");
    if (!body) return;
    const text = $("previewText").value || "";
    const size = +$("previewSize").value || 64;
    const track = +$("previewTrack").value || 0;
    previewState.track = track;
    $("previewTrackVal").textContent = signed(track);
    $("sizeVal").textContent = String(size);

    const weight = WEIGHTS.find((w) => w.key === $("previewWeight").value) || WEIGHTS[2];
    const variant = +$("previewVariant").value || 0;
    previewState.weight = weight.key;
    previewState.variant = variant;

    const chunks = wrapText(text, 32);
    const sections = [];
    let totalMissing = 0;
    for (const line of chunks) {
      const r = buildSpecimenLine(line, { weight: weight.key, variant, size, track });
      totalMissing += r.missing;
      sections.push(
        '<div class="specimen"><div class="cap"><span>' + escapeHtml(text ? t("preview_text") : "") +
        '</span><span class="mono">' + r.count + "</span></div>" + r.svg + "</div>"
      );
    }

    sections.push(
      '<div class="specimen"><div class="cap"><span>ABCDEFGHIJKLM</span><span class="mono">caps</span></div>' +
      buildSpecimenLine("ABCDEFGHIJKLM", { weight: weight.key, variant, size: size * 0.72, track }).svg + "</div>"
    );
    sections.push(
      '<div class="specimen"><div class="cap"><span>NOPQRSTUVWXYZ</span><span class="mono">caps</span></div>' +
      buildSpecimenLine("NOPQRSTUVWXYZ", { weight: weight.key, variant, size: size * 0.72, track }).svg + "</div>"
    );
    const hasLower = Array.from("abcdefghijklm").some((ch) =>
      variantStrokes(ch, variant).length || variantStrokes(ch, 0).length ||
      variantFills(ch, variant).length || variantFills(ch, 0).length
    );
    if (hasLower) {
      sections.push(
        '<div class="specimen"><div class="cap"><span>abcdefghijklm</span><span class="mono">lower</span></div>' +
        buildSpecimenLine("abcdefghijklm", { weight: weight.key, variant, size: size * 0.72, track }).svg + "</div>"
      );
      sections.push(
        '<div class="specimen"><div class="cap"><span>nopqrstuvwxyz</span><span class="mono">lower</span></div>' +
        buildSpecimenLine("nopqrstuvwxyz", { weight: weight.key, variant, size: size * 0.72, track }).svg + "</div>"
      );
    }
    sections.push(
      '<div class="specimen"><div class="cap"><span>0123456789 &amp;?!</span><span class="mono">figures</span></div>' +
      buildSpecimenLine("0123456789 &?!", { weight: weight.key, variant, size: size * 0.72, track }).svg + "</div>"
    );

    if (!drawnCount()) {
      body.innerHTML = '<div class="specimen empty"><p>' + escapeHtml(t("p_empty")) + "</p></div>";
    } else {
      body.innerHTML = sections.join("");
    }

    const n = drawnCount();
    $("previewStats").textContent = t("p_stats", { w: t(weight.nameKey), n }) +
      (totalMissing ? " · " + t("p_missing", { n: totalMissing }) : "");
  }

  function fillPreviewControls() {
    const weightSel = $("previewWeight");
    const variantSel = $("previewVariant");
    weightSel.textContent = "";
    variantSel.textContent = "";
    for (const w of WEIGHTS) {
      if (!state.font.on[w.key]) continue;
      const o = document.createElement("option");
      o.value = w.key;
      o.textContent = t(w.nameKey);
      weightSel.appendChild(o);
    }
    if (!weightSel.options.length) {
      const o = document.createElement("option");
      o.value = "r";
      o.textContent = t("wn_r");
      weightSel.appendChild(o);
    }
    weightSel.value = previewState.weight;
    if (!weightSel.value) weightSel.value = weightSel.options[0].value;
    for (let i = 1; i <= 3; i++) {
      const o = document.createElement("option");
      o.value = String(i - 1);
      o.textContent = t("p_variant", { n: i });
      variantSel.appendChild(o);
    }
    variantSel.value = String(previewState.variant || 0);
    $("previewSize").value = $("previewSize").value || "64";
    $("previewTrack").value = String(state.font.tracking);
    $("sizeVal").textContent = $("previewSize").value;
  }

  function openPreview() {
    previewState.variant = currentVariant();
    const enabled = WEIGHTS.find((w) => w.key === previewState.weight && state.font.on[w.key]) || WEIGHTS.find((w) => state.font.on[w.key]) || WEIGHTS[2];
    previewState.weight = enabled.key;
    fillPreviewControls();
    const first = drawnCount() > 0 ? "Handgloves" : "Handgloves";
    if (!$("previewText").value) $("previewText").value = first;
    renderPreview();
    openDialog("dlgPreview");
  }

  /* ------------------------------------------------------------------ *
   * Export
   * ------------------------------------------------------------------ */

  function updateExportSummary() {
    if (!$("exportFamily")) return;
    const weights = selectedWeights();
    $("exportFamily").textContent = (state.font.name || t("untitled")).trim();
    $("exportWeights").textContent = weights.length ? weights.map((w) => t(WEIGHTS.find((x) => x.key === w.key).nameKey)).join(" · ") : "—";
    const n = drawnCount();
    $("exportCoverage").textContent = n + " / " + ALL_CHARS.length + " " + t("progl");
  }

  function openExport() {
    if (!drawnCount()) { toast(t("export_empty")); return; }
    if (!selectedWeights().length) { toast(t("export_none")); return; }
    lastZip = null;
    lastZipName = "";
    updateExportSummary();
    $("exportProgress").hidden = true;
    $("exportNote").hidden = true;
    $("exportBar").style.width = "0%";
    $("exportStep").textContent = "0 %";
    $("exportGo").disabled = false;
    $("exportGo").textContent = t("export_go");
    openDialog("dlgExport");
  }

  function fontProjectForBuild() {
    return {
      format: "letterloom-project/1",
      canvas: Object.assign({}, state.canvas),
      settings: {
        smooth: state.settings.smooth,
        weight: state.settings.weight,
      },
      font: {
        name: state.font.name || t("untitled"),
        tracking: state.font.tracking,
        wordSpace: state.font.wordSpace,
        weights: selectedWeights(),
      },
      glyphs: serialize().glyphs,
      meta: {
        copyright: "Generated with Letterloom. " + new Date().getFullYear(),
        license: "This font is free to use, modify and share.",
        licenseUrl: "https://github.com/arslanahmedawan/letterloom",
        url: "https://github.com/arslanahmedawan/letterloom",
      },
    };
  }

  async function generateFonts() {
    if (exporting) return;
    if (lastZip) {
      triggerDownload(lastZip, lastZipName);
      toast(t("e_downloaded", { name: lastZipName }));
      Sound.stamp();
      return;
    }
    if (!selectedWeights().length) { toast(t("export_none")); return; }
    if (!drawnCount()) { toast(t("export_empty")); return; }
    if (!window.FontForge) { toast(t("e_fail")); return; }

    exporting = true;
    exportCancelled = false;
    lastZip = null;
    const go = $("exportGo");
    go.disabled = true;
    go.textContent = t("e_busy");
    $("exportProgress").hidden = false;
    $("exportNote").hidden = true;
    setExportProgress(0, t("e_preparing"));

    const project = fontProjectForBuild();
    try {
      const result = await window.FontForge.build(project, {
        cancelled: () => exportCancelled,
        onProgress: (frac, msg) => {
          setExportProgress(frac, msg);
        },
      });
      if (exportCancelled) throw new Error("cancelled");
      const family = slug(state.font.name || "letterloom");
      const zipName = family + "-fonts.zip";
      lastZip = new Blob([result.zip], { type: "application/zip" });
      lastZipName = zipName;
      triggerDownload(lastZip, zipName);
      setExportProgress(1, t("e_done"));
      $("exportNote").hidden = false;
      let note = t("e_done");
      if (result.report && result.report.length) {
        note += " " + t("e_reports", { n: result.report.length });
      }
      $("exportNote").textContent = note;
      go.textContent = t("e_zip");
      go.disabled = false;
      Sound.stamp();
      toast(t("e_downloaded", { name: zipName }));
    } catch (err) {
      if (err && err.message === "cancelled") {
        setExportProgress(0, t("e_cancelled"));
        go.textContent = t("export_go");
      } else {
        console.error(err);
        setExportProgress(0, t("e_fail"));
        go.textContent = t("export_go");
      }
      go.disabled = false;
    } finally {
      exporting = false;
    }
  }

  function setExportProgress(frac, msg) {
    const pct = Math.max(0, Math.min(100, Math.round(frac * 100)));
    $("exportBar").style.width = pct + "%";
    $("exportStep").textContent = t("e_progress", { p: pct, msg: msg || "" });
    if (msg) {
      $("exportStep").textContent = pct + " % — " + msg;
    }
  }

  function applyImageGlyphs(glyphMap, variant, overwrite) {
    const vi = clamp(parseInt(variant, 10) || 0, 0, 2);
    const items = [];
    const seen = new Set();
    let skipped = 0;
    let dupes = 0;
    for (const ch of Object.keys(glyphMap || {})) {
      if (!CHAR_SET.has(ch)) continue;
      if (seen.has(ch)) { dupes++; continue; }
      seen.add(ch);
      const shape = glyphMap[ch];
      const strokes = shape && Array.isArray(shape.strokes) ? shape.strokes : [];
      const fills = shape && Array.isArray(shape.fills) ? shape.fills : [];
      if (!strokes.length && !fills.length) continue;
      const g = getGlyph(ch, true);
      const v = g.variants[vi];
      if (!overwrite && (v.strokes.length || v.fills.length)) { skipped++; continue; }
      items.push({
        char: ch,
        vi,
        before: {
          strokes: v.strokes.map((s) => s.map((p) => [p[0], p[1]])),
          fills: v.fills.map((c) => c.map((p) => [p[0], p[1]])),
        },
      });
      v.strokes = strokes.map((s) => s.map((p) => [round1(p[0]), round1(p[1])]));
      v.fills = fills.map((c) => c.map((p) => [round1(p[0]), round1(p[1])]));
    }
    if (items.length) {
      history.push({ type: "replace", items });
      if (history.length > 120) history.shift();
      selectChar(items[0].char, vi, true);
      queueSave();
    }
    return { imported: items.length, skipped, dupes };
  }

  function downloadProject() {
    const data = JSON.stringify(serialize(), null, 2);
    const name = slug(state.font.name || "letterloom") + "-letterloom.json";
    triggerDownload(new Blob([data], { type: "application/json" }), name);
    toast(t("saved_file"));
    Sound.tick();
  }

  function importProject(file) {
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) { toast(t("import_fail")); return; }
    const reader = new FileReader();
    reader.onerror = () => toast(t("import_fail"));
    reader.onload = () => {
      let raw = null;
      try { raw = JSON.parse(String(reader.result)); } catch (e) { toast(t("import_fail")); return; }
      const loaded = normalizeLoaded(raw);
      if (!loaded) { toast(t("import_fail")); return; }
      if (drawnCount() > 0 && !window.confirm(t("import_confirm"))) return;
      state = loaded;
      state.current = { char: "A", variant: 0 };
      history = [];
      syncSettingsUI();
      applyLanguage();
      renderAll();
      saveNow();
      toast(t("import_ok"));
      Sound.stamp();
    };
    reader.readAsText(file);
  }

  function resetProject() {
    if (!window.confirm(t("reset_confirm"))) return;
    const sound = state.settings.sound;
    state = defaultState();
    state.settings.sound = sound;
    history = [];
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* ignore */ }
    syncSettingsUI();
    applyLanguage();
    renderAll();
    saveNow();
    goStep(1);
    toast(t("reset_done"));
  }

  function loadDemo() {
    if (drawnCount() > 0 && !window.confirm(t("demo_confirm"))) return;
    if (!window.DEMO_GLYPHS) { toast(t("import_fail")); return; }
    const S = CAP_PX / 21;
    const keys = Object.keys(window.DEMO_GLYPHS);
    let loaded = 0;
    for (const ch of keys) {
      if (!CHAR_SET.has(ch)) continue;
      const entry = window.DEMO_GLYPHS[ch];
      if (!entry || !entry.d) continue;
      const strokes = parseHershey(entry.d);
      if (!strokes.length) continue;
      let minX = Infinity, maxX = -Infinity;
      for (const s of strokes) for (const p of s) { if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0]; }
      const cx = (minX + maxX) / 2;
      const built = strokes.map((s) => s.map((p) => [
        round1(280 + (p[0] - cx) * S),
        round1(CANVAS.baseline + (p[1] - 22) * S),
      ]));
      state.glyphs[ch] = { variants: [{ strokes: built }, { strokes: [] }, { strokes: [] }] };
      loaded++;
    }

    // The Hershey set has no accent marks; add a small, consistent set so the
    // composed accented letters look like typographic accents rather than
    // full-size punctuation.
    const demoMarks = {
      "´": [[[258, 150], [292, 112]]],
      "`": [[[268, 112], [302, 150]]],
      "^": [[[252, 150], [280, 112], [308, 150]]],
      "¨": [[[262, 138]], [[298, 138]]],
      "~": [[[248, 145], [266, 124], [286, 148], [304, 126]]],
    };
    for (const ch of Object.keys(demoMarks)) {
      if (!CHAR_SET.has(ch)) continue;
      state.glyphs[ch] = { variants: [{ strokes: demoMarks[ch] }, { strokes: [] }, { strokes: [] }] };
    }

    if (!loaded) { toast(t("import_fail")); return; }
    if (!state.font.name || state.font.name === "My Handwriting" || state.font.name === "Ma police") {
      state.font.name = t("demo_name");
    }
    state.current = { char: "A", variant: 0 };
    state.settings.smooth = 2;
    history = [];
    $("fontName").value = state.font.name;
    syncSettingsUI();
    renderAll();
    saveNow();
    toast(t("demo_loaded"));
    Sound.stamp();
  }

  function parseHershey(d) {
    const tokens = String(d).match(/[ML]|-?\d+(?:\.\d+)?/g) || [];
    const strokes = [];
    let cur = null;
    let i = 0;
    while (i < tokens.length) {
      const cmd = tokens[i++];
      if (cmd === "M") {
        const x = +tokens[i++], y = +tokens[i++];
        cur = [[x, y]];
        strokes.push(cur);
      } else if (cmd === "L") {
        if (!cur) { cur = []; strokes.push(cur); }
        while (i < tokens.length && tokens[i] !== "M" && tokens[i] !== "L") {
          const x = +tokens[i++], y = +tokens[i++];
          if (isFinite(x) && isFinite(y)) cur.push([x, y]);
        }
      }
    }
    return strokes.filter((s) => s.length);
  }

  /* ------------------------------------------------------------------ *
   * Dialogs
   * ------------------------------------------------------------------ */

  function openDialog(id) {
    const el = $(id);
    if (!el) return;
    if (openDialogId && openDialogId !== id) closeDialog(true);
    lastFocus = document.activeElement;
    openDialogId = id;
    el.hidden = false;
    const focusable = el.querySelector("button, input, select, textarea, [tabindex]");
    if (focusable) setTimeout(() => { try { focusable.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }, 30);
    if (id === "dlgExport") updateExportSummary();
  }

  function closeDialog(silent) {
    if (!openDialogId) return;
    const closing = openDialogId;
    if (closing === "dlgExport" && exporting) exportCancelled = true;
    if (closing === "dlgWelcome") markWelcomeSeen();
    const el = $(closing);
    if (el) el.hidden = true;
    openDialogId = null;
    if (!silent && lastFocus && lastFocus.focus) {
      try { lastFocus.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }
    if (!silent) Sound.clack();
  }

  function bindDialogs() {
    document.querySelectorAll(".overlay").forEach((ov) => {
      ov.addEventListener("mousedown", (evt) => { if (evt.target === ov) closeDialog(); });
    });
    document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => closeDialog()));

    // focus trap
    document.addEventListener("keydown", (evt) => {
      if (evt.key !== "Tab" || !openDialogId) return;
      const dlg = $(openDialogId);
      if (!dlg) return;
      const items = [...dlg.querySelectorAll("button, input, select, textarea, a[href], [tabindex]:not([tabindex='-1'])")]
        .filter((el) => !el.disabled && el.offsetParent !== null);
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (evt.shiftKey && document.activeElement === first) { evt.preventDefault(); last.focus(); }
      else if (!evt.shiftKey && document.activeElement === last) { evt.preventDefault(); first.focus(); }
    });
  }

  function openHelp(index) {
    const topics = window.I18N.en.help_topics || [];
    helpIndex = clamp(index || 0, 0, topics.length - 1);
    renderHelp(helpIndex);
    openDialog("dlgHelp");
  }

  function renderHelp(index) {
    const topics = window.I18N.en.help_topics || [];
    helpIndex = clamp(index, 0, topics.length - 1);
    const topic = topics[helpIndex];
    const nav = $("helpTopics");
    nav.textContent = "";
    topics.forEach((tp, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "help-topic";
      b.textContent = tp.t;
      if (i === helpIndex) b.setAttribute("aria-current", "true");
      b.addEventListener("click", () => { Sound.tick(); renderHelp(i); });
      nav.appendChild(b);
    });

    let html = "<h1>" + escapeHtml(topic.h) + "</h1>";
    if (topic.intro) html += '<p class="intro">' + escapeHtml(topic.intro) + "</p>";
    if (topic.steps) {
      html += "<ol>";
      for (const s of topic.steps) html += "<li><b>" + escapeHtml(s[0]) + ".</b> " + escapeHtml(s[1]) + "</li>";
      html += "</ol>";
    }
    if (topic.p) for (const p of topic.p) html += "<p>" + escapeHtml(p) + "</p>";
    if (topic.tip) html += '<div class="tip"><b aria-hidden="true">i</b><p>' + escapeHtml(topic.tip) + "</p></div>";
    $("helpBody").innerHTML = html;
    $("helpBody").scrollTop = 0;
    $("helpCount").textContent = (helpIndex + 1) + " / " + topics.length;
  }

  /* ------------------------------------------------------------------ *
   * Phone pairing
   * ------------------------------------------------------------------ */

  function startPairing() {
    if (!window.LetterloomPair) { toast(t("phone_no_lib")); return; }
    stopPairing(true);
    $("phoneBox").hidden = false;
    $("qrWrap").hidden = true;
    $("phoneState").textContent = t("phone_wait");
    $("phoneStatus").classList.remove("on");
    $("phoneLink").value = "";
    pair = window.LetterloomPair.start({
      onId(id) {
        try {
          const url = new URL("pad.html", location.href);
          url.hash = "p=" + id;
          if (window.LETTERLOOM_PAD_BASE) {
            const base = String(window.LETTERLOOM_PAD_BASE);
            pairLink = base.replace(/\/?$/, "/") + "pad.html#p=" + id;
          } else {
            pairLink = url.href;
          }
        } catch (e) {
          pairLink = "pad.html#p=" + id;
        }
        $("phoneLink").value = pairLink;
        $("qrWrap").hidden = false;
        try {
          if (window.qrcode) {
            const qr = window.qrcode(0, "M");
            qr.addData(pairLink);
            qr.make();
            $("qrCode").innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
          }
        } catch (e) { /* ignore */ }
      },
      onOpen() {
        markPhoneAlive();
        Sound.tick();
        broadcastState(true);
        startPhoneWatch();
      },
      onClose() {
        markPhoneLost();
      },
      onError() {
        if (!pairConnected) {
          $("phoneState").textContent = t("phone_err");
          $("phoneStatus").classList.remove("on");
        }
      },
      onData: handleRemote,
    });
  }

  function markPhoneAlive() {
    pairConnected = true;
    lastPhoneSeen = Date.now();
    $("phoneStatus").classList.add("on");
    $("phoneState").textContent = t("phone_connected");
    $("qrWrap").hidden = true;
  }

  function markPhoneLost() {
    pairConnected = false;
    stopPhoneWatch();
    $("phoneStatus").classList.remove("on");
    $("phoneState").textContent = t("phone_lost");
    $("qrWrap").hidden = false;
    remoteStroke = null;
    drawScene();
  }

  function startPhoneWatch() {
    stopPhoneWatch();
    phoneWatch = setInterval(() => {
      if (!pairConnected) return;
      if (!pair || !pair.isOpen() || Date.now() - lastPhoneSeen > 12000) markPhoneLost();
    }, 3000);
  }

  function stopPhoneWatch() {
    if (phoneWatch) { clearInterval(phoneWatch); phoneWatch = null; }
  }

  function stopPairing(silent) {
    if (pair) {
      try { pair.stop(); } catch (e) { /* ignore */ }
      pair = null;
    }
    stopPhoneWatch();
    pairConnected = false;
    remoteStroke = null;
    $("phoneStatus").classList.remove("on");
    $("phoneState").textContent = t("phone_off");
    $("phoneBox").hidden = true;
    $("qrWrap").hidden = true;
    if (!silent) Sound.clack();
  }

  function handleRemote(evt) {
    if (!evt || typeof evt.t !== "string") return;
    markPhoneAlive();
    if (evt.t === "ping") {
      try { if (pair) pair.send({ t: "pong" }); } catch (e) { /* ignore */ }
      return;
    }
    switch (evt.t) {
      case "s": {
        if (!isFinite(evt.x) || !isFinite(evt.y)) return;
        remoteStroke = [snapPoint([clamp(+evt.x, 0, CANVAS.width), clamp(+evt.y, 0, CANVAS.height)])];
        paintScene();
        break;
      }
      case "m": {
        if (!remoteStroke || !Array.isArray(evt.ps)) return;
        for (const p of evt.ps.slice(0, 200)) {
          if (!Array.isArray(p) || !isFinite(p[0]) || !isFinite(p[1])) continue;
          const np = [clamp(+p[0], 0, CANVAS.width), clamp(+p[1], 0, CANVAS.height)];
          const last = remoteStroke[remoteStroke.length - 1];
          if (Math.hypot(np[0] - last[0], np[1] - last[1]) > 0.8) remoteStroke.push(np);
        }
        paintScene();
        break;
      }
      case "e": {
        if (remoteStroke) {
          commitStroke(remoteStroke, false);
          remoteStroke = null;
          paintScene();
        }
        break;
      }
      case "undo": undo(); break;
      case "clear": clearGlyph(false); break;
      case "next": stepChar(1); break;
      case "prev": stepChar(-1); break;
      case "var": if (Number.isInteger(evt.i)) selectVariant(evt.i); break;
      case "hello": broadcastState(true); break;
      default: break;
    }
  }

  function broadcastState(force) {
    if (!pair || !pair.isOpen()) return;
    clearTimeout(broadcastTimer);
    const send = () => {
      const ch = currentChar();
      const vi = currentVariant();
      const ghostIndex = vi > 0 ? vi - 1 : 1;
      try {
        pair.send({
          t: "state",
          label: ch,
          vi,
          strokes: currentStrokes(),
          ghost: variantStrokes(ch, ghostIndex),
          brush: (state.settings.weight / 100) * CAP_PX,
          smooth: state.settings.smooth,
          snap: state.settings.snap,
          ghostOn: state.settings.ghost,
        });
      } catch (e) { /* ignore */ }
    };
    if (force) send(); else broadcastTimer = setTimeout(send, 70);
  }

  /* ------------------------------------------------------------------ *
   * Actions & wiring
   * ------------------------------------------------------------------ */

  function isCompact() {
    return window.matchMedia("(max-width: 980px)").matches;
  }

  function goStep(n) {
    const cols = $("cols");
    cols.setAttribute("data-step", String(n));
    document.querySelectorAll("#steps [data-step]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-step") === String(n)));
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (n === 2) drawScene();
  }

  function toast(msg) {
    const el = $("toast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 3200);
  }

  function renderAll() {
    updateGuideLabels();
    updateCounts();
    renderGlyphList();
    renderVariantTabs();
    updateCharDisplay();
    drawScene();
    syncSettingsUI();
    renderWeightList();
    updateExportSummary();
    setSaveState(saveState === "error" ? "error" : "saved");
  }

  function versionKey() {
    // bump when the project format changes
    return "letterloom-project-v1";
  }

  function bindActions() {
    $("filterAll").addEventListener("click", () => { listFilter = "all"; Sound.tick(); renderGlyphList(); });
    $("filterTodo").addEventListener("click", () => { listFilter = "todo"; Sound.tick(); renderGlyphList(); });
    $("prevChar").addEventListener("click", () => stepChar(-1));
    $("nextChar").addEventListener("click", () => stepChar(1));
    $("undoBtn").addEventListener("click", undo);
    $("clearBtn").addEventListener("click", () => clearGlyph(true));

    $("helpBtn").addEventListener("click", () => openHelp(0));
    $("guideBtn").addEventListener("click", () => openHelp(0));
    $("previewBtn").addEventListener("click", openPreview);
    $("exportBtn").addEventListener("click", openExport);
    $("saveBtn").addEventListener("click", downloadProject);
    $("exportProject").addEventListener("click", downloadProject);
    $("importBtn").addEventListener("click", () => $("importFile").click());
    $("importFile").addEventListener("change", (evt) => {
      const f = evt.target.files && evt.target.files[0];
      evt.target.value = "";
      if (f) importProject(f);
    });
    $("resetBtn").addEventListener("click", resetProject);
    $("demoBtn").addEventListener("click", loadDemo);
    $("exportGo").addEventListener("click", generateFonts);

    $("previewText").addEventListener("input", renderPreview);
    $("previewSize").addEventListener("input", renderPreview);
    $("previewTrack").addEventListener("input", renderPreview);
    $("previewWeight").addEventListener("change", renderPreview);
    $("previewVariant").addEventListener("change", renderPreview);

    $("replayWelcome").addEventListener("click", () => {
      closeDialog();
      openWelcome(true);
    });

    document.querySelectorAll("#steps [data-step]").forEach((b) => {
      b.addEventListener("click", () => goStep(+b.getAttribute("data-step")));
    });

    // welcome actions
    $("welcomeStart").addEventListener("click", () => {
      closeDialog();
      markWelcomeSeen();
      if (isCompact()) goStep(2);
      setTimeout(() => { try { canvas.focus(); } catch (e) { /* ignore */ } }, 50);
    });
    $("welcomeDemo").addEventListener("click", () => {
      closeDialog();
      markWelcomeSeen();
      loadDemo();
      goStep(2);
    });

    // phone
    $("phoneBtn").addEventListener("click", startPairing);
    $("phoneStop").addEventListener("click", () => stopPairing(false));
    $("phoneCopy").addEventListener("click", async () => {
      const input = $("phoneLink");
      if (!input.value) return;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(input.value);
        else { input.select(); document.execCommand("copy"); }
        toast(t("phone_copied"));
      } catch (e) {
        input.select();
        toast(t("copy_fail"));
      }
    });

    // Let the user close the welcome with a click outside too.
    $("dlgWelcome").addEventListener("mousedown", (evt) => {
      if (evt.target === $("dlgWelcome")) { closeDialog(); markWelcomeSeen(); }
    });

    window.addEventListener("resize", () => {
      drawScene();
    });
    window.addEventListener("beforeunload", () => {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(serialize())); } catch (e) { /* ignore */ }
    });

    // Prevent Enter in preview text from submitting anything.
    $("previewText").addEventListener("keydown", (evt) => {
      if (evt.key === "Enter") evt.preventDefault();
    });
  }

  function openWelcome(force) {
    let seen = false;
    try { seen = localStorage.getItem(WELCOME_KEY) === "1"; } catch (e) { /* ignore */ }
    const params = new URLSearchParams(location.search);
    if (params.get("welcome") === "0" && !force) return;
    if (seen && !force) return;
    if (!force && drawnCount() > 0) { markWelcomeSeen(); return; }
    openDialog("dlgWelcome");
  }

  function markWelcomeSeen() {
    try { localStorage.setItem(WELCOME_KEY, "1"); } catch (e) { /* ignore */ }
  }

  /* ------------------------------------------------------------------ *
   * Boot
   * ------------------------------------------------------------------ */

  function boot() {
    if (!canvas || !ctx) return;

    if (window.LETTERLOOM_REPO_URL) {
      const repo = $("repoLink");
      if (repo) repo.href = window.LETTERLOOM_REPO_URL;
    }

    const loaded = loadLocal();
    sizeCanvas();
    updateGuideLabels();
    bindSettings();
    bindDialogs();
    bindActions();
    syncSettingsUI();
    applyLanguage();
    renderAll();
    setSaveState("saved", loaded ? t("saved") : t("status_ready"));

    // If the storage read failed, still offer a clean start.
    if (!loaded) {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(serialize())); } catch (e) {
        setSaveState("error", t("err_storage"));
      }
    }

    // Deep link: #pad=... belongs to pad.html; ignore here.
    const params = new URLSearchParams(location.search);
    if (params.get("intro") === "1") {
      try { localStorage.removeItem(WELCOME_KEY); } catch (e) { /* ignore */ }
    }
    setTimeout(() => openWelcome(false), 350);

    // Restore last selection if present.
    updateCharDisplay();
    drawScene();
    goStep(2);

    // Register the service worker for offline use (not on file://).
    if ("serviceWorker" in navigator && location.protocol !== "file:") {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }

    // Expose a small API for debugging and for the phone bridge.
    window.__letterloom = {
      get state() { return state; },
      select: selectChar,
      selectVariant,
      undo,
      clear: clearGlyph,
      step: stepChar,
      broadcast: broadcastState,
      serialize,
      applyImageGlyphs,
      openDialog,
      closeDialog,
      toast,
      hasChar: (ch) => CHAR_SET.has(ch),
      get settings() { return state.settings; },
    };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
