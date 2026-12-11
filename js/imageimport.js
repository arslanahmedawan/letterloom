/*!
 * Letterloom — import letters from an image
 * Segments glyphs, suggests labels, skeletonises them and writes editable strokes.
 * Copyright (c) 2026 Letterloom contributors · GPL-3.0-or-later
 */
(function () {
  "use strict";

  const MAX_SOURCE = 1500;
  const MAX_GLYPH = 220;
  const NORM = 48;
  const BASELINE = 470;
  const TARGET_CAP = 140;
  const TARGET_X = 300;
  const LATIN = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const ASCENDERS = new Set("bdfhklt".split(""));
  const DESCENDERS = new Set("gjpqy".split(""));
  const TEMPLATE_FONTS = [
    "Arial, Helvetica, sans-serif",
    "Verdana, Geneva, sans-serif",
    "Georgia, Times New Roman, serif",
    "Courier New, Courier, monospace",
    "Trebuchet MS, sans-serif",
  ];

  const state = {
    file: null,
    source: null,
    results: [],
    templates: null,
    mode: "auto",
    invert: false,
    busy: false,
  };

  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const tick = () => new Promise((r) => setTimeout(r, 0));

  function t(key, vars) {
    let s = (window.I18N && window.I18N.en && window.I18N.en[key]) || key;
    if (vars) for (const k of Object.keys(vars)) s = s.split("{" + k + "}").join(vars[k]);
    return s;
  }

  function toast(msg) {
    if (window.__letterloom && window.__letterloom.toast) window.__letterloom.toast(msg);
  }

  function openDialog() {
    if (window.__letterloom && window.__letterloom.openDialog) window.__letterloom.openDialog("dlgImage");
    else $("dlgImage").hidden = false;
  }

  function closeDialog() {
    if (window.__letterloom && window.__letterloom.closeDialog) window.__letterloom.closeDialog();
    else $("dlgImage").hidden = true;
  }

  /* ------------------------------------------------------------------ *
   * Image loading
   * ------------------------------------------------------------------ */

  async function loadFile(file) {
    if (!file || !/^image\//.test(file.type || "")) {
      toast(t("image_failed"));
      return;
    }
    state.file = file;
    setHint(t("image_loading"));
    analysisReset();
    let img = null;
    try {
      img = await loadImage(file);
    } catch (e) {
      toast(t("image_failed"));
      setHint(t("image_failed"));
      return;
    }
    const ratio = Math.min(1, MAX_SOURCE / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * ratio));
    const h = Math.max(1, Math.round(img.naturalHeight * ratio));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    state.source = { canvas, width: w, height: h, threshold: 0, invert: false, mask: null };
    state.results = [];
    $("imagePreviewPanel").hidden = false;
    $("imageInfo").textContent = w + " × " + h + " px";
    $("imageAnalyze").disabled = false;
    $("imageStep2").hidden = true;
    $("imageStep1").hidden = false;
    drawPreview();
    setHint(t("image_hint"));
  }

  function loadImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("image")); };
      img.src = url;
    });
  }

  function drawPreview(labels) {
    if (!state.source) return;
    const canvas = $("imagePreview");
    canvas.width = state.source.width;
    canvas.height = state.source.height;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(state.source.canvas, 0, 0);
    if (!state.results.length) return;

    ctx.save();
    ctx.lineWidth = Math.max(1.5, canvas.width / 800);
    ctx.font = Math.max(10, Math.round(canvas.width / 90)) + "px ui-monospace, monospace";
    ctx.textBaseline = "bottom";
    for (const r of state.results) {
      const low = r.confidence > 0 && r.confidence < 0.5;
      ctx.strokeStyle = low ? "#c2760a" : "#2563eb";
      ctx.strokeRect(r.x, r.y, r.w, r.h);
      if (r.label) {
        const tx = r.x;
        const ty = Math.max(12, r.y - 3);
        const tw = ctx.measureText(r.label).width + 8;
        ctx.fillStyle = "rgba(255,255,255,.88)";
        ctx.fillRect(tx, ty - 13, tw, 14);
        ctx.fillStyle = low ? "#a05a00" : "#1d4ed8";
        ctx.fillText(r.label, tx + 4, ty);
      }
    }
    ctx.restore();
  }

  function setHint(msg) {
    $("imageHint").textContent = msg || "";
  }

  function analysisReset() {
    state.results = [];
    $("imageStep2").hidden = true;
    $("imageStep1").hidden = false;
    $("imageStatus").textContent = "";
    $("imageGrid").textContent = "";
  }

  /* ------------------------------------------------------------------ *
   * Thresholding, components, lines
   * ------------------------------------------------------------------ */

  function otsu(gray) {
    const hist = new Uint32Array(256);
    for (let i = 0; i < gray.length; i++) hist[gray[i]]++;
    const total = gray.length;
    let sum = 0;
    for (let i = 0; i < 256; i++) sum += i * hist[i];
    let sumB = 0, wB = 0, best = 0, threshold = 128;
    for (let i = 0; i < 256; i++) {
      wB += hist[i];
      if (!wB) continue;
      const wF = total - wB;
      if (!wF) break;
      sumB += i * hist[i];
      const mB = sumB / wB;
      const mF = (sum - sumB) / wF;
      const between = wB * wF * (mB - mF) * (mB - mF);
      if (between > best) { best = between; threshold = i; }
    }
    return threshold;
  }

  function buildMask() {
    const { canvas, width: w, height: h } = state.source;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const img = ctx.getImageData(0, 0, w, h).data;
    const gray = new Uint8Array(w * h);
    for (let i = 0, j = 0; i < gray.length; i++, j += 4) {
      gray[i] = Math.round(0.299 * img[j] + 0.587 * img[j + 1] + 0.114 * img[j + 2]);
    }
    let threshold = otsu(gray);
    if (threshold < 16) threshold = 128;
    if (threshold > 239) threshold = 239;
    const invert = $("imageInvert").checked;
    const mask = new Uint8Array(w * h);
    for (let i = 0; i < gray.length; i++) {
      const on = invert ? gray[i] > threshold : gray[i] < threshold;
      mask[i] = on ? 1 : 0;
    }
    state.source.threshold = threshold;
    state.source.invert = invert;
    state.source.mask = mask;
    state.source.gray = gray;
  }

  function connectedComponents(mask, w, h) {
    const seen = new Uint8Array(w * h);
    const comps = [];
    const stack = new Int32Array(w * h);
    const minArea = Math.max(12, Math.round(w * h * 0.000004));
    for (let start = 0; start < mask.length; start++) {
      if (!mask[start] || seen[start]) continue;
      let top = 0;
      stack[top++] = start;
      seen[start] = 1;
      let area = 0;
      let x0 = w, y0 = h, x1 = 0, y1 = 0;
      while (top) {
        const p = stack[--top];
        const x = p % w;
        const y = (p - x) / w;
        area++;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dy) continue;
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            const q = ny * w + nx;
            if (mask[q] && !seen[q]) { seen[q] = 1; stack[top++] = q; }
          }
        }
      }
      const bw = x1 - x0 + 1;
      const bh = y1 - y0 + 1;
      if (area >= minArea && bw >= 2 && bh >= 2 && area < w * h * 0.7) {
        comps.push({ x: x0, y: y0, w: bw, h: bh, area });
      }
    }
    return comps;
  }

  function mergeComponents(comps) {
    const sorted = comps.slice().sort((a, b) => (a.y + a.h) - (b.y + b.h));
    const used = new Uint8Array(sorted.length);
    const out = [];
    for (let i = 0; i < sorted.length; i++) {
      if (used[i]) continue;
      used[i] = 1;
      const base = Object.assign({}, sorted[i]);
      let changed = true;
      while (changed) {
        changed = false;
        for (let j = 0; j < sorted.length; j++) {
          if (used[j]) continue;
          const b = sorted[j];
          const overlap = Math.min(base.x + base.w, b.x + b.w) - Math.max(base.x, b.x);
          const minW = Math.min(base.w, b.w);
          const gap = Math.max(0, Math.max(base.y, b.y) - Math.min(base.y + base.h, b.y + b.h));
          const ratio = Math.min(base.area, b.area) / Math.max(base.area, b.area);
          const near = gap <= Math.max(base.h, b.h) * 0.4;
          if (overlap > minW * 0.35 && near && (ratio < 0.45 || Math.min(base.h, b.h) < Math.max(base.h, b.h) * 0.6)) {
            const x0 = Math.min(base.x, b.x);
            const y0 = Math.min(base.y, b.y);
            const x1 = Math.max(base.x + base.w, b.x + b.w);
            const y1 = Math.max(base.y + base.h, b.y + b.h);
            base.x = x0; base.y = y0; base.w = x1 - x0; base.h = y1 - y0;
            base.area += b.area;
            used[j] = 1;
            changed = true;
          }
        }
      }
      out.push(base);
    }
    return out;
  }

  function orderByLines(comps) {
    const sorted = comps.slice().sort((a, b) => (a.y + a.h / 2) - (b.y + b.h / 2) || a.x - b.x);
    const lines = [];
    for (const c of sorted) {
      let line = null;
      for (const l of lines) {
        const overlap = Math.min(l.bottom, c.y + c.h) - Math.max(l.top, c.y);
        const minH = Math.min(l.bottom - l.top, c.h);
        if (overlap > -minH * 0.18) { line = l; break; }
      }
      if (line) {
        line.top = Math.min(line.top, c.y);
        line.bottom = Math.max(line.bottom, c.y + c.h);
        line.items.push(c);
      } else {
        lines.push({ top: c.y, bottom: c.y + c.h, items: [c] });
      }
    }
    lines.sort((a, b) => a.top - b.top);
    const out = [];
    lines.forEach((line, li) => {
      line.items.sort((a, b) => a.x - b.x);
      line.items.forEach((c) => { c.line = li; out.push(c); });
    });
    return out;
  }

  /* ------------------------------------------------------------------ *
   * Template classifier
   * ------------------------------------------------------------------ */

  function maskCanvas(mask, w, h) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const ctx = c.getContext("2d");
    const im = ctx.createImageData(w, h);
    for (let i = 0, j = 0; i < mask.length; i++, j += 4) {
      const v = mask[i] ? 0 : 255;
      im.data[j] = im.data[j + 1] = im.data[j + 2] = v;
      im.data[j + 3] = 255;
    }
    ctx.putImageData(im, 0, 0);
    return c;
  }

  function trimMask(mask, w, h) {
    let x0 = w, y0 = h, x1 = 0, y1 = 0, found = false;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (mask[y * w + x]) {
          found = true;
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    if (!found) return null;
    return { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }

  function normalizeMask(mask, w, h) {
    const box = trimMask(mask, w, h);
    if (!box) return null;
    const src = maskCanvas(mask, w, h);
    const out = document.createElement("canvas");
    out.width = NORM; out.height = NORM;
    const ctx = out.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, NORM, NORM);
    const scale = Math.min(42 / box.w, 42 / box.h);
    const dw = Math.max(1, Math.round(box.w * scale));
    const dh = Math.max(1, Math.round(box.h * scale));
    ctx.drawImage(src, box.x0, box.y0, box.w, box.h, Math.round((NORM - dw) / 2), Math.round((NORM - dh) / 2), dw, dh);
    const data = ctx.getImageData(0, 0, NORM, NORM).data;
    const outMask = new Uint8Array(NORM * NORM);
    for (let i = 0, j = 0; i < outMask.length; i++, j += 4) outMask[i] = data[j] < 140 ? 1 : 0;
    return { mask: outMask, ar: box.w / box.h };
  }

  function dilate(mask, size) {
    const out = new Uint8Array(size * size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (!mask[y * size + x]) continue;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && ny >= 0 && nx < size && ny < size) out[ny * size + nx] = 1;
          }
        }
      }
    }
    return out;
  }

  function buildTemplates() {
    const templates = [];
    for (const font of TEMPLATE_FONTS) {
      for (const ch of LATIN) {
        const canvas = document.createElement("canvas");
        canvas.width = 96; canvas.height = 96;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, 96, 96);
        ctx.fillStyle = "#000";
        ctx.font = "64px " + font;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(ch, 48, 52);
        const data = ctx.getImageData(0, 0, 96, 96).data;
        const mask = new Uint8Array(96 * 96);
        for (let i = 0, j = 0; i < mask.length; i++, j += 4) mask[i] = data[j] < 140 ? 1 : 0;
        const norm = normalizeMask(mask, 96, 96);
        if (!norm) continue;
        templates.push({ char: ch, mask: norm.mask, ar: norm.ar, dil: dilate(norm.mask, NORM) });
      }
    }
    state.templates = templates;
    return templates;
  }

  function compareMask(glyph, tmpl) {
    let inter = 0, union = 0;
    for (let i = 0; i < glyph.dil.length; i++) {
      const a = glyph.dil[i], b = tmpl.dil[i];
      if (a && b) inter++;
      if (a || b) union++;
    }
    const iou = union ? inter / union : 0;
    const arPenalty = Math.min(1, Math.abs(Math.log(glyph.ar / tmpl.ar)) / 1.4);
    return iou * 0.88 + (1 - arPenalty) * 0.12;
  }

  function classifyCrop(result) {
    const mask = cropMask(result);
    const norm = normalizeMask(mask.mask, mask.w, mask.h);
    if (!norm) return { char: "", conf: 0, candidates: [] };
    const glyph = { mask: norm.mask, dil: dilate(norm.mask, NORM), ar: norm.ar };
    const templates = state.templates || buildTemplates();
    const ranked = [];
    for (const tmpl of templates) {
      ranked.push({ char: tmpl.char, score: compareMask(glyph, tmpl) });
    }
    ranked.sort((a, b) => b.score - a.score);
    const best = ranked[0] || { char: "", score: 0 };
    return { char: best.char, conf: best.score, candidates: ranked.slice(0, 10) };
  }

  function cropMask(result) {
    const { width: w, height: h, mask } = state.source;
    const pad = 2;
    const x0 = Math.max(0, result.x - pad);
    const y0 = Math.max(0, result.y - pad);
    const x1 = Math.min(w, result.x + result.w + pad);
    const y1 = Math.min(h, result.y + result.h + pad);
    const cw = x1 - x0, ch = y1 - y0;
    const out = new Uint8Array(cw * ch);
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) out[y * cw + x] = mask[(y0 + y) * w + (x0 + x)] ? 1 : 0;
    }
    return { mask: out, w: cw, h: ch };
  }

  /* ------------------------------------------------------------------ *
   * Skeleton + trace
   * ------------------------------------------------------------------ */

  function thin(input, w, h) {
    const img = input.slice();
    let changed = true, iter = 0;
    const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : img[y * w + x]);
    while (changed && iter++ < 80) {
      changed = false;
      for (let step = 0; step < 2; step++) {
        const del = [];
        for (let y = 1; y < h - 1; y++) {
          for (let x = 1; x < w - 1; x++) {
            if (!img[y * w + x]) continue;
            const p2 = at(x, y - 1), p3 = at(x + 1, y - 1), p4 = at(x + 1, y);
            const p5 = at(x + 1, y + 1), p6 = at(x, y + 1), p7 = at(x - 1, y + 1);
            const p8 = at(x - 1, y), p9 = at(x - 1, y - 1);
            const B = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;
            if (B < 2 || B > 6) continue;
            const A = (p2 === 0 && p3 === 1 ? 1 : 0) + (p3 === 0 && p4 === 1 ? 1 : 0) +
              (p4 === 0 && p5 === 1 ? 1 : 0) + (p5 === 0 && p6 === 1 ? 1 : 0) +
              (p6 === 0 && p7 === 1 ? 1 : 0) + (p7 === 0 && p8 === 1 ? 1 : 0) +
              (p8 === 0 && p9 === 1 ? 1 : 0) + (p9 === 0 && p2 === 1 ? 1 : 0);
            if (A !== 1) continue;
            if (step === 0) {
              if (p2 * p4 * p6 !== 0 || p4 * p6 * p8 !== 0) continue;
            } else {
              if (p2 * p4 * p8 !== 0 || p2 * p6 * p8 !== 0) continue;
            }
            del.push(y * w + x);
          }
        }
        if (del.length) {
          changed = true;
          for (const i of del) img[i] = 0;
        }
      }
    }
    return img;
  }

  function skeletonPaths(img, w, h) {
    const deg = new Uint8Array(w * h);
    const neighbours = (i) => {
      const x = i % w, y = (i - x) / w;
      const out = [];
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const q = ny * w + nx;
          if (img[q]) out.push(q);
        }
      }
      return out;
    };
    const fg = [];
    for (let i = 0; i < img.length; i++) if (img[i]) { fg.push(i); deg[i] = neighbours(i).length; }
    const usedPixel = new Uint8Array(w * h);
    const usedEdge = new Set();
    const edgeKey = (a, b) => (a < b ? a + ":" + b : b + ":" + a);
    const paths = [];

    function walk(start, second) {
      const pts = [start, second];
      usedPixel[start] = usedPixel[second] = 1;
      usedEdge.add(edgeKey(start, second));
      let prev = start, cur = second, guard = 0;
      while (guard++ < w * h) {
        if (cur === start) break;
        if (deg[cur] !== 2) break;
        const ns = neighbours(cur).filter((n) => n !== prev);
        if (ns.length !== 1) break;
        const next = ns[0];
        if (usedEdge.has(edgeKey(cur, next))) {
          if (next === start) break;
          break;
        }
        usedEdge.add(edgeKey(cur, next));
        usedPixel[next] = 1;
        pts.push(next);
        prev = cur; cur = next;
      }
      if (pts.length >= 3) paths.push(pts);
    }

    for (const start of fg) {
      if (deg[start] === 2) continue;
      for (const nb of neighbours(start)) {
        if (usedEdge.has(edgeKey(start, nb))) continue;
        walk(start, nb);
      }
    }
    for (const start of fg) {
      if (usedPixel[start]) continue;
      const ns = neighbours(start);
      if (!ns.length) continue;
      walk(start, ns[0]);
    }
    return paths;
  }

  function clampThreshold(t) {
    if (!isFinite(t) || t < 32) return 127;
    if (t > 239) return 220;
    return t;
  }

  function smoothClosed(points, passes, radius) {
    let out = points.map((p) => [p[0], p[1]]);
    const r = Math.max(1, radius || 1);
    for (let pass = 0; pass < (passes || 2); pass++) {
      const next = [];
      for (let i = 0; i < out.length; i++) {
        let sx = 0, sy = 0, n = 0;
        for (let k = -r; k <= r; k++) {
          const p = out[(i + k + out.length) % out.length];
          sx += p[0]; sy += p[1]; n++;
        }
        next.push([sx / n, sy / n]);
      }
      out = next;
    }
    return out;
  }

  function traceStrokes(result, lineInfo) {
    const { canvas, width: sw, height: sh } = state.source;
    const pad = 2;
    const bx = Math.max(0, result.x - pad);
    const by = Math.max(0, result.y - pad);
    const bw = Math.min(sw - bx, result.w + pad * 2);
    const bh = Math.min(sh - by, result.h + pad * 2);
    const f = Math.min(1, MAX_GLYPH / Math.max(bw, bh));
    const cw = Math.max(4, Math.round(bw * f));
    const ch = Math.max(4, Math.round(bh * f));
    const c = document.createElement("canvas");
    c.width = cw; c.height = ch;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, cw, ch);
    ctx.drawImage(canvas, bx, by, bw, bh, 0, 0, cw, ch);
    const data = ctx.getImageData(0, 0, cw, ch).data;
    const gray = new Uint8Array(cw * ch);
    for (let i = 0, j = 0; i < gray.length; i++, j += 4) {
      gray[i] = Math.round(0.299 * data[j] + 0.587 * data[j + 1] + 0.114 * data[j + 2]);
    }
    const threshold = clampThreshold(otsu(gray));
    const mask = new Uint8Array(cw * ch);
    for (let i = 0; i < gray.length; i++) {
      mask[i] = state.source.invert ? (gray[i] > threshold ? 1 : 0) : (gray[i] < threshold ? 1 : 0);
    }
    const thinMask = thin(mask, cw, ch);
    const paths = skeletonPaths(thinMask, cw, ch);

    const centerX = result.x + result.w / 2;
    const scale = lineInfo.scale;
    const baseline = lineInfo.baseline;
    const strokes = [];
    for (const p of paths) {
      const mapped = p.map((idx) => {
        const px = idx % cw;
        const py = (idx - px) / cw;
        const sx = bx + (px / cw) * bw;
        const sy = by + (py / ch) * bh;
        return [280 + (sx - centerX) * scale, BASELINE - (baseline - sy) * scale];
      });
      let simp = mapped;
      try {
        if (window.FontForge && window.FontForge._internal) simp = window.FontForge._internal.simplify(mapped, 1.2);
      } catch (e) { /* ignore */ }
      if (simp.length < 2) continue;
      let len = 0;
      for (let i = 1; i < simp.length; i++) len += Math.hypot(simp[i][0] - simp[i - 1][0], simp[i][1] - simp[i - 1][1]);
      if (len < 4) continue;
      strokes.push(simp.map((p) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]));
    }
    if (!strokes.length) {
      const cx = 280;
      const cy = BASELINE - (baseline - (result.y + result.h / 2)) * scale;
      strokes.push([[Math.round(cx * 10) / 10, Math.round(cy * 10) / 10]]);
    }
    return strokes;
  }

  function traceFills(result, lineInfo) {
    const { canvas, width: sw, height: sh } = state.source;
    const pad = 2;
    const bx = Math.max(0, result.x - pad);
    const by = Math.max(0, result.y - pad);
    const bw = Math.min(sw - bx, result.w + pad * 2);
    const bh = Math.min(sh - by, result.h + pad * 2);
    const f = Math.min(1, MAX_GLYPH / Math.max(bw, bh));
    const cw = Math.max(4, Math.round(bw * f));
    const ch = Math.max(4, Math.round(bh * f));
    const c = document.createElement("canvas");
    c.width = cw; c.height = ch;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, cw, ch);
    ctx.drawImage(canvas, bx, by, bw, bh, 0, 0, cw, ch);
    const data = ctx.getImageData(0, 0, cw, ch).data;
    const gray = new Uint8Array(cw * ch);
    for (let i = 0, j = 0; i < gray.length; i++, j += 4) {
      gray[i] = Math.round(0.299 * data[j] + 0.587 * data[j + 1] + 0.114 * data[j + 2]);
    }
    const threshold = clampThreshold(otsu(gray));
    const mask = new Uint8Array(cw * ch);
    for (let i = 0; i < gray.length; i++) {
      mask[i] = state.source.invert ? (gray[i] > threshold ? 1 : 0) : (gray[i] < threshold ? 1 : 0);
    }
    let loops = [];
    try {
      loops = window.FontForge._internal.traceMask(mask, cw, ch);
    } catch (e) { loops = []; }
    const centerX = result.x + result.w / 2;
    const scale = lineInfo.scale;
    const baseline = lineInfo.baseline;
    const fills = [];
    for (const loop of loops) {
      if (loop.length < 4) continue;
      const mapped = loop.map((p) => {
        const sx = bx + (p[0] / cw) * bw;
        const sy = by + (p[1] / ch) * bh;
        return [280 + (sx - centerX) * scale, BASELINE - (baseline - sy) * scale];
      });
      let simp = smoothClosed(mapped, 2, 1);
      try {
        if (window.FontForge && window.FontForge._internal) simp = window.FontForge._internal.simplify(simp, 1.1);
      } catch (e) { /* ignore */ }
      if (simp.length < 3) continue;
      fills.push(simp.map((p) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]));
    }
    return fills;
  }



  function lineInfos(results) {
    const lines = new Map();
    for (const r of results) {
      if (!lines.has(r.line)) lines.set(r.line, []);
      lines.get(r.line).push(r);
    }
    const info = new Map();
    for (const [li, items] of lines) {
      const labels = items.map((r) => r.label).filter(Boolean);
      const upper = labels.some((c) => /[A-Z0-9]/.test(c));
      const lower = labels.some((c) => /[a-z]/.test(c));
      const asc = labels.some((c) => ASCENDERS.has(c));
      const targetTop = upper || (lower && asc) || !labels.length ? TARGET_CAP : TARGET_X;
      let bottoms = items.filter((r) => !DESCENDERS.has(r.label)).map((r) => r.y + r.h);
      if (!bottoms.length) bottoms = items.map((r) => r.y + r.h);
      bottoms.sort((a, b) => a - b);
      const baseline = bottoms[Math.min(bottoms.length - 1, Math.floor(bottoms.length * 0.7))];
      const top = Math.min.apply(null, items.map((r) => r.y));
      const scale = clamp((BASELINE - targetTop) / Math.max(30, baseline - top), 0.2, 7);
      info.set(li, { scale, baseline, targetTop, top });
    }
    return info;
  }

  function analyze() {
    if (!state.source || state.busy) return;
    state.busy = true;
    setAnalyzeBusy(true);
    setHint(t("image_working"));
    $("imageAnalyze").textContent = t("image_working");
    setTimeout(async () => {
      try {
        buildMask();
        let comps = connectedComponents(state.source.mask, state.source.width, state.source.height);
        comps = mergeComponents(comps);
        comps = orderByLines(comps);
        if (!comps.length) {
          setHint(t("image_no_glyphs"));
          toast(t("image_no_glyphs"));
          state.busy = false;
          setAnalyzeBusy(false);
          return;
        }
        state.results = comps.map((c) => ({
          x: c.x, y: c.y, w: c.w, h: c.h, line: c.line, label: "", confidence: 0, use: true,
        }));
        applyOrderLabels(false);
        if ($("imageMode").value === "auto") {
          await ensureTemplates();
          for (let i = 0; i < state.results.length; i++) {
            const cls = classifyCrop(state.results[i]);
            state.results[i].label = cls.char;
            state.results[i].confidence = cls.conf;
            state.results[i].candidates = cls.candidates || [];
            if (i % 3 === 2) await tick();
          }
          harmoniseCase();
        } else {
          for (const r of state.results) r.confidence = 1;
        }
        renderReview();
        drawPreview();
        $("imageStep1").hidden = true;
        $("imageStep2").hidden = false;
        setHint(t("image_ready", { n: state.results.length }));
      } catch (e) {
        console.error(e);
        toast(t("image_failed"));
        setHint(t("image_failed"));
      } finally {
        state.busy = false;
        setAnalyzeBusy(false);
      }
    }, 20);
  }

  function ensureTemplates() {
    if (state.templates) return Promise.resolve();
    const ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    return ready.then(() => tick()).then(() => { buildTemplates(); });
  }

  function harmoniseCase() {
    const lines = new Map();
    for (const r of state.results) {
      if (!lines.has(r.line)) lines.set(r.line, []);
      lines.get(r.line).push(r);
    }
    for (const items of lines.values()) {
      let upper = 0, lower = 0;
      for (const r of items) {
        if (/[A-Z]/.test(r.label)) upper++;
        else if (/[a-z]/.test(r.label)) lower++;
      }
      if (upper + lower < 2) continue;
      const preferUpper = upper > lower;
      for (const r of items) {
        const isLower = /[a-z]/.test(r.label);
        const isUpper = /[A-Z]/.test(r.label);
        if ((preferUpper && !isLower) || (!preferUpper && !isUpper)) continue;
        const alt = (r.candidates || []).find((c) =>
          (preferUpper ? /[A-Z]/ : /[a-z]/).test(c.char) && c.score >= r.confidence - 0.035
        );
        if (alt) {
          r.label = alt.char;
          r.confidence = alt.score;
        }
      }
    }
  }

  function applyOrderLabels(render) {
    if ($("imageMode").value !== "order") return;
    const seq = Array.from($("imageSeq").value || "");
    state.results.forEach((r, i) => {
      r.label = seq[i] || "";
      r.confidence = 1;
    });
    if (render) {
      renderReview();
      drawPreview();
    }
  }

  function setAnalyzeBusy(busy) {
    const btn = $("imageAnalyze");
    btn.disabled = busy || !state.source;
    btn.textContent = busy ? t("image_working") : t("image_analyse");
  }

  function renderReview() {
    const grid = $("imageGrid");
    grid.textContent = "";
    $("imageCount").textContent = String(state.results.length);
    state.results.forEach((r, i) => {
      const card = document.createElement("div");
      card.className = "image-card" + (r.confidence > 0 && r.confidence < 0.5 ? " low" : "");
      const thumb = document.createElement("canvas");
      thumb.width = 96; thumb.height = 96;
      const ctx = thumb.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, 96, 96);
      const scale = Math.min(88 / r.w, 88 / r.h);
      const dw = r.w * scale, dh = r.h * scale;
      ctx.drawImage(state.source.canvas, r.x, r.y, r.w, r.h, (96 - dw) / 2, (96 - dh) / 2, dw, dh);
      const row = document.createElement("div");
      row.className = "image-card-row";
      const input = document.createElement("input");
      input.className = "text-input";
      input.maxLength = 2;
      input.value = r.label;
      input.setAttribute("aria-label", "Label for glyph " + (i + 1));
      input.addEventListener("input", () => {
        r.label = Array.from(input.value.trim())[0] || "";
        input.value = r.label;
        card.classList.toggle("low", false);
        drawPreview();
      });
      const conf = document.createElement("span");
      conf.className = "conf";
      conf.textContent = r.confidence > 0 ? Math.round(r.confidence * 100) + "%" : "—";
      row.append(input, conf);
      const use = document.createElement("label");
      use.className = "use";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = r.use !== false;
      cb.addEventListener("change", () => { r.use = cb.checked; });
      use.append(cb, document.createTextNode("Use"));
      card.append(thumb, row, use);
      grid.appendChild(card);
    });
    $("imageStatus").textContent = "";
  }

  async function doImport() {
    if (state.busy || !state.results.length) return;
    const selected = state.results.filter((r) => r.use !== false && r.label);
    if (!selected.length) {
      $("imageStatus").textContent = t("image_need_label");
      return;
    }
    state.busy = true;
    $("imageDoImport").disabled = true;
    $("imageDoImport").textContent = t("image_importing");
    await tick();
    const infos = lineInfos(state.results);
    const map = {};
    let dupes = 0;
    let unlabelled = 0;
    try {
      for (const r of selected) {
        if (!window.__letterloom || !window.__letterloom.hasChar(r.label)) { unlabelled++; continue; }
        if (map[r.label]) { dupes++; continue; }
        map[r.label] = { fills: traceFills(r, infos.get(r.line) || { scale: 2.1, baseline: r.y + r.h }) };
      }
    } catch (e) {
      console.error(e);
      state.busy = false;
      $("imageDoImport").disabled = false;
      $("imageDoImport").textContent = t("image_import");
      $("imageStatus").textContent = t("image_failed");
      return;
    }
    if (!Object.keys(map).length) {
      state.busy = false;
      $("imageDoImport").disabled = false;
      $("imageDoImport").textContent = t("image_import");
      $("imageStatus").textContent = t("image_need_label");
      return;
    }
    const res = window.__letterloom.applyImageGlyphs(map, $("imageVariant").value, $("imageOverwrite").checked);
    state.busy = false;
    closeDialog();
    let msg = t("image_imported", { n: res.imported });
    if (res.skipped) msg += " " + t("image_skipped", { n: res.skipped });
    if (res.dupes + dupes) msg += " " + t("image_dupes", { n: res.dupes + dupes });
    toast(msg);
  }

  /* ------------------------------------------------------------------ *
   * Wiring
   * ------------------------------------------------------------------ */

  function resetDialog() {
    state.file = null;
    state.source = null;
    state.results = [];
    $("imagePreviewPanel").hidden = true;
    $("imageStep1").hidden = false;
    $("imageStep2").hidden = true;
    $("imageAnalyze").disabled = true;
    $("imageAnalyze").textContent = t("image_analyse");
    $("imageGrid").textContent = "";
    $("imageStatus").textContent = "";
    $("imageFile").value = "";
    $("imageSeqWrap").hidden = $("imageMode").value !== "order";
    $("imageInfo").textContent = "";
    setHint(t("image_hint"));
  }

  function init() {
    $("imageImportBtn").addEventListener("click", () => {
      resetDialog();
      openDialog();
    });
    $("imageFile").addEventListener("change", (evt) => {
      const f = evt.target.files && evt.target.files[0];
      evt.target.value = "";
      if (f) loadFile(f);
    });
    $("imageChange").addEventListener("click", () => $("imageFile").click());
    const drop = $("imageDrop");
    ["dragenter", "dragover"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("drag"); }));
    ["dragleave", "drop"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove("drag"); }));
    drop.addEventListener("drop", (e) => {
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) loadFile(f);
    });
    $("imageMode").addEventListener("change", () => {
      $("imageSeqWrap").hidden = $("imageMode").value !== "order";
    });
    $("imageSeq").addEventListener("input", () => applyOrderLabels(true));
    $("imageAnalyze").addEventListener("click", analyze);
    $("imageBack").addEventListener("click", () => {
      $("imageStep2").hidden = true;
      $("imageStep1").hidden = false;
    });
    $("imageDoImport").addEventListener("click", doImport);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  window.LetterloomImageImport = { open: () => { resetDialog(); openDialog(); } };
})();
