/*!
 * Letterloom — font engine
 * Turns freehand strokes into real OpenType (.otf / .ttf) fonts, entirely in the browser.
 *
 * Copyright (c) 2026 Letterloom contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * The engine is a clean, dependency-free reimplementation of the ideas behind
 * in-browser handwriting-font makers. It is not derived from any existing
 * source code. See NOTICE.md for credits and inspiration.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.FontForge = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* ------------------------------------------------------------------ *
   * Geometry helpers
   * ------------------------------------------------------------------ */

  const UPM = 1000;
  const CAP_HEIGHT = 700;
  const BEARING = 48;
  const SPACE_WIDTH = 300;
  const DEFAULT_GAP = 26;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const round = Math.round;
  const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

  function bboxOf(contours) {
    let xMin = Infinity, yMin = Infinity, xMax = -Infinity, yMax = -Infinity;
    for (const c of contours) {
      for (const p of c) {
        if (p[0] < xMin) xMin = p[0];
        if (p[0] > xMax) xMax = p[0];
        if (p[1] < yMin) yMin = p[1];
        if (p[1] > yMax) yMax = p[1];
      }
    }
    if (!isFinite(xMin)) return { xMin: 0, yMin: 0, xMax: 0, yMax: 0, width: 0, height: 0 };
    return { xMin, yMin, xMax, yMax, width: xMax - xMin, height: yMax - yMin };
  }

  function signedArea(contour) {
    let a = 0;
    for (let i = 0, n = contour.length; i < n; i++) {
      const p = contour[i], q = contour[(i + 1) % n];
      a += p[0] * q[1] - q[0] * p[1];
    }
    return a / 2;
  }

  function pointInPolygon(pt, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], yi = poly[i][1];
      const xj = poly[j][0], yj = poly[j][1];
      const hit = yi > pt[1] !== yj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi;
      if (hit) inside = !inside;
    }
    return inside;
  }

  function reverseContour(c) {
    return c.slice().reverse();
  }

  function translateContours(contours, dx, dy) {
    return contours.map((c) => c.map((p) => [p[0] + dx, p[1] + dy]));
  }

  function mergeContours(a, b) {
    return a.concat(b);
  }

  /* Douglas–Peucker on an open polyline. */
  function simplify(points, tolerance) {
    if (points.length <= 2) return points.slice();
    const keep = new Uint8Array(points.length);
    keep[0] = keep[points.length - 1] = 1;
    const stack = [[0, points.length - 1]];
    while (stack.length) {
      const [first, last] = stack.pop();
      if (last <= first + 1) continue;
      const a = points[first], b = points[last];
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const len = Math.hypot(dx, dy) || 1;
      let maxD = -1, maxI = -1;
      for (let i = first + 1; i < last; i++) {
        const p = points[i];
        const d = Math.abs(dy * (p[0] - a[0]) - dx * (p[1] - a[1])) / len;
        if (d > maxD) { maxD = d; maxI = i; }
      }
      if (maxD > tolerance) {
        keep[maxI] = 1;
        stack.push([first, maxI], [maxI, last]);
      }
    }
    const out = [];
    for (let i = 0; i < points.length; i++) if (keep[i]) out.push(points[i]);
    return out;
  }

  /* Smooth a freehand polyline. amount 0..12, roughly the averaging radius. */
  function smoothStroke(points, amount) {
    if (points.length < 3 || amount <= 0) return points.map((p) => [p[0], p[1]]);
    // Resample at a small fixed spacing so smoothing is stable at any speed.
    const spacing = 2.2;
    const res = [[points[0][0], points[0][1]]];
    let carry = 0;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      const seg = dist(a, b);
      if (seg < 1e-6) continue;
      let t = spacing - carry;
      while (t <= seg) {
        res.push([a[0] + ((b[0] - a[0]) * t) / seg, a[1] + ((b[1] - a[1]) * t) / seg]);
        t += spacing;
      }
      carry = seg - (t - spacing);
    }
    const last = points[points.length - 1];
    if (dist(res[res.length - 1], last) > 0.6) res.push([last[0], last[1]]);
    const radius = Math.max(1, Math.round(amount * 0.85));
    let out = res;
    for (let pass = 0; pass < 3; pass++) {
      const next = [];
      for (let i = 0; i < out.length; i++) {
        const lo = Math.max(0, i - radius), hi = Math.min(out.length - 1, i + radius);
        let sx = 0, sy = 0, n = 0;
        for (let j = lo; j <= hi; j++) { sx += out[j][0]; sy += out[j][1]; n++; }
        next.push([sx / n, sy / n]);
      }
      out = next;
    }
    return out;
  }

  /* ------------------------------------------------------------------ *
   * Rasterisation + marching squares
   * ------------------------------------------------------------------ */

  const RASTER_SCALE = 0.62; // raster pixels per font unit
  const ALPHA_THRESHOLD = 128;

  function makeCanvas(w, h) {
    if (typeof document !== "undefined") {
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      return c;
    }
    return null;
  }

  /*
   * Convert canvas strokes into closed vector contours in font units.
   * Returns { contours, bbox } or null.
   */
  function rasterizeStrokes(strokes, opts) {
    const scale = opts.scale;
    const baseline = opts.baseline;
    const brushUnits = Math.max(8, opts.brush);
    const smooth = opts.smooth || 0;

    // Stroke points -> font-unit space (y up), then compute bbox.
    const prepared = [];
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const stroke of strokes) {
      if (!stroke || !stroke.length) continue;
      const pts = smoothStroke(stroke, smooth);
      const converted = pts.map((p) => [p[0] * scale, (baseline - p[1]) * scale]);
      for (const p of converted) {
        if (p[0] < minX) minX = p[0];
        if (p[0] > maxX) maxX = p[0];
        if (p[1] < minY) minY = p[1];
        if (p[1] > maxY) maxY = p[1];
      }
      prepared.push(converted);
    }
    if (!prepared.length || !isFinite(minX)) return null;

    const pad = brushUnits / 2 + 24;
    const rasterW = Math.max(8, Math.ceil((maxX - minX + pad * 2) * RASTER_SCALE));
    const rasterH = Math.max(8, Math.ceil((maxY - minY + pad * 2) * RASTER_SCALE));
    if (rasterW * rasterH > 4_000_000) return null; // guard against absurd input

    const canvas = makeCanvas(rasterW, rasterH);
    if (!canvas) return null;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.clearRect(0, 0, rasterW, rasterH);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#000";
    ctx.fillStyle = "#000";
    ctx.lineWidth = Math.max(1, brushUnits * RASTER_SCALE);

    const toRaster = (p) => [
      (p[0] - minX + pad) * RASTER_SCALE,
      (maxY + pad - p[1]) * RASTER_SCALE,
    ];

    for (const pts of prepared) {
      if (pts.length === 1) {
        const [x, y] = toRaster(pts[0]);
        ctx.beginPath();
        ctx.arc(x, y, ctx.lineWidth / 2, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      ctx.beginPath();
      let [x, y] = toRaster(pts[0]);
      ctx.moveTo(x, y);
      for (let i = 1; i < pts.length; i++) {
        [x, y] = toRaster(pts[i]);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    const img = ctx.getImageData(0, 0, rasterW, rasterH).data;
    const mask = new Uint8Array(rasterW * rasterH);
    for (let i = 0, j = 3; i < mask.length; i++, j += 4) {
      mask[i] = img[j] >= ALPHA_THRESHOLD ? 1 : 0;
    }

    const loops = traceMask(mask, rasterW, rasterH);
    const contours = [];
    const unitPerRaster = 1 / RASTER_SCALE;
    let alphaCount = 0;
    for (let i = 3; i < img.length; i += 4) if (img[i] >= ALPHA_THRESHOLD) alphaCount++;
    for (const loop of loops) {
      if (loop.length < 4) continue;
      let pts = loop.map((p) => [
        p[0] * unitPerRaster + minX - pad,
        maxY + pad - p[1] * unitPerRaster,
      ]);
      if (pts.length > 1) {
        const a = pts[0], b = pts[pts.length - 1];
        if (Math.abs(a[0] - b[0]) < 0.01 && Math.abs(a[1] - b[1]) < 0.01) pts.pop();
      }
      pts = simplify(pts, 2.2);
      if (pts.length < 3) continue;
      const area = Math.abs(signedArea(pts));
      if (area < 12) continue;
      contours.push(pts);
    }
    if (!contours.length) {
      if (opts.debug) return { contours: [], debug: { prepared: prepared.length, rasterW, rasterH, alphaCount, loops: loops.length } };
      return null;
    }
    return { contours };
  }

  /* Marching squares over a binary mask. Returns closed pixel-space loops. */
  function traceMask(mask, w, h) {
    const segments = [];
    const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : mask[y * w + x]);
    const key = (x, y) => `${x * 2}_${y * 2}`;

    for (let y = -1; y < h; y++) {
      for (let x = -1; x < w; x++) {
        const tl = at(x, y), tr = at(x + 1, y), br = at(x + 1, y + 1), bl = at(x, y + 1);
        const idx = (tl << 3) | (tr << 2) | (br << 1) | bl;
        if (idx === 0 || idx === 15) continue;
        const T = [x + 0.5, y];
        const R = [x + 1, y + 0.5];
        const B = [x + 0.5, y + 1];
        const L = [x, y + 0.5];
        // Segments in raster space (x right, y down).
        let segs;
        switch (idx) {
          case 1: segs = [[L, B]]; break;                 // bl
          case 2: segs = [[B, R]]; break;                 // br
          case 3: segs = [[L, R]]; break;                 // bottom row
          case 4: segs = [[T, R]]; break;                 // tr
          case 5: {
            const avg = (tl + tr + br + bl) / 4;
            segs = avg > 0.5 ? [[T, L], [R, B]] : [[T, R], [L, B]];
            break;
          }
          case 6: segs = [[T, B]]; break;                 // right column
          case 7: segs = [[T, L]]; break;                 // outside tl
          case 8: segs = [[T, L]]; break;                 // tl
          case 9: segs = [[T, B]]; break;                 // left column
          case 10: {
            const avg = (tl + tr + br + bl) / 4;
            segs = avg > 0.5 ? [[T, R], [L, B]] : [[T, L], [R, B]];
            break;
          }
          case 11: segs = [[T, R]]; break;                // outside br
          case 12: segs = [[L, R]]; break;                // top row
          case 13: segs = [[R, B]]; break;                // outside bl? (tl+tr+bl)
          case 14: segs = [[L, B]]; break;                // outside tr
          case 15: segs = []; break;
          default: segs = [];
        }
        for (const s of segs) segments.push(s);
      }
    }

    // Stitch segments into loops using rounded endpoint keys.
    const adj = new Map();
    const add = (a, b) => {
      const ka = key(a[0], a[1]);
      const kb = key(b[0], b[1]);
      if (!adj.has(ka)) adj.set(ka, []);
      if (!adj.has(kb)) adj.set(kb, []);
      adj.get(ka).push({ k: kb, p: b });
      adj.get(kb).push({ k: ka, p: a });
    };
    for (const [a, b] of segments) add(a, b);

    const loops = [];
    const seenEdge = new Set();
    const edgeId = (a, b) => (a < b ? a + "|" + b : b + "|" + a);

    for (const [startKey, nbrs] of adj) {
      for (const first of nbrs) {
        const eid = edgeId(startKey, first.k);
        if (seenEdge.has(eid)) continue;
        const loop = [];
        let prevKey = startKey;
        let curKey = first.k;
        let guard = 0;
        while (guard++ < 2_000_000) {
          seenEdge.add(edgeId(prevKey, curKey));
          const entry = adj.get(prevKey);
          const point = entry ? entry.find((e) => e.k === curKey) : null;
          // Record the shared point once.
          if (point) loop.push(point.p);
          if (curKey === startKey) break;
          const options = adj.get(curKey) || [];
          const next = options.find((e) => e.k !== prevKey);
          if (!next) break;
          prevKey = curKey;
          curKey = next.k;
        }
        if (loop.length > 3) loops.push(loop);
      }
    }
    return loops;
  }

  /* ------------------------------------------------------------------ *
   * Contour orientation for the two outline flavours
   * ------------------------------------------------------------------ */

  function orientContours(contours, mode) {
    // mode "cff": outer counter-clockwise (positive area), holes clockwise.
    // mode "ttf": outer clockwise, holes counter-clockwise.
    const boxes = contours.map(bboxOf);
    const oriented = [];
    for (let i = 0; i < contours.length; i++) {
      const pt = contours[i][0];
      let depth = 0;
      for (let j = 0; j < contours.length; j++) {
        if (i === j) continue;
        if (pointInPolygon(pt, contours[j])) depth++;
      }
      const outer = depth % 2 === 0;
      const area = signedArea(contours[i]);
      const wantPositive = mode === "cff" ? outer : !outer;
      let c = contours[i];
      if ((area > 0) !== wantPositive) c = reverseContour(c);
      oriented.push(c);
    }
    return oriented;
  }

  /* ------------------------------------------------------------------ *
   * Outlines: CFF (cubic) and TrueType (quadratic)
   * ------------------------------------------------------------------ */

  function cffCharstring(contours, advanceWidth) {
    const bytes = [];
    const num = (v) => { for (const b of cffInt(v)) bytes.push(b); };
    // Width is the first operand of the first stack-clearing operator.
    num(round(advanceWidth));
    if (!contours.length) { bytes.push(14); return Uint8Array.from(bytes); }

    // Move to start of first contour.
    const start = contours[0][0];
    num(round(start[0]));
    num(round(start[1]));
    bytes.push(21); // rmoveto

    let curX = round(start[0]), curY = round(start[1]);
    for (const contour of contours) {
      // Start each subsequent contour with its own moveto.
      if (contour !== contours[0]) {
        const s = contour[0];
        num(round(s[0] - curX));
        num(round(s[1] - curY));
        bytes.push(21);
        curX = round(s[0]);
        curY = round(s[1]);
      }
      const n = contour.length;
      if (n < 3) continue;
      for (let i = 0; i < n; i++) {
        const p0 = contour[i];
        const p1 = contour[(i + 1) % n];
        const prev = contour[(i - 1 + n) % n];
        const next = contour[(i + 2) % n];
        const c1 = [
          p0[0] + (p1[0] - prev[0]) / 6,
          p0[1] + (p1[1] - prev[1]) / 6,
        ];
        const c2 = [
          p1[0] - (next[0] - p0[0]) / 6,
          p1[1] - (next[1] - p0[1]) / 6,
        ];
        const ex = round(p1[0]), ey = round(p1[1]);
        num(round(c1[0]) - curX);
        num(round(c1[1]) - curY);
        num(round(c2[0]) - round(c1[0]));
        num(round(c2[1]) - round(c1[1]));
        num(ex - round(c2[0]));
        num(ey - round(c2[1]));
        bytes.push(8); // rrcurveto
        curX = ex; curY = ey;
      }
    }
    bytes.push(14); // endchar
    return Uint8Array.from(bytes);
  }

  function ttfGlyphData(contours) {
    if (!contours.length) return new Uint8Array(0);

    const allPoints = [];
    const ends = [];
    for (const contour of contours) {
      const n = contour.length;
      if (n < 2) continue;
      const pts = [];
      if (n === 2) {
        pts.push({ x: round(contour[0][0]), y: round(contour[0][1]), on: true });
        pts.push({ x: round(contour[1][0]), y: round(contour[1][1]), on: true });
      } else {
        const s = [
          (contour[n - 1][0] + contour[0][0]) / 2,
          (contour[n - 1][1] + contour[0][1]) / 2,
        ];
        pts.push({ x: round(s[0]), y: round(s[1]), on: true });
        for (let i = 0; i < n; i++) {
          const p = contour[i];
          const q = contour[(i + 1) % n];
          pts.push({ x: round(p[0]), y: round(p[1]), on: false });
          if (i < n - 1) {
            pts.push({ x: round((p[0] + q[0]) / 2), y: round((p[1] + q[1]) / 2), on: true });
          }
        }
      }
      // Drop a trailing duplicate of the start point (closed contour).
      while (pts.length > 1) {
        const a = pts[0], b = pts[pts.length - 1];
        if (a.x === b.x && a.y === b.y && a.on === b.on) pts.pop(); else break;
      }
      if (pts.length < 2) continue;
      allPoints.push(...pts);
      ends.push(allPoints.length - 1);
    }
    if (!allPoints.length) return new Uint8Array(0);

    let xMin = Infinity, yMin = Infinity, xMax = -Infinity, yMax = -Infinity;
    for (const p of allPoints) {
      if (p.x < xMin) xMin = p.x;
      if (p.x > xMax) xMax = p.x;
      if (p.y < yMin) yMin = p.y;
      if (p.y > yMax) yMax = p.y;
    }

    const flags = [];
    const xs = [];
    const ys = [];
    let px = 0, py = 0;
    for (const p of allPoints) {
      let flag = p.on ? 0x01 : 0;
      const dx = p.x - px;
      const dy = p.y - py;
      if (dx === 0) flag |= 0x10;
      else if (Math.abs(dx) < 256) { flag |= 0x02; if (dx > 0) flag |= 0x10; }
      if (dy === 0) flag |= 0x20;
      else if (Math.abs(dy) < 256) { flag |= 0x04; if (dy > 0) flag |= 0x20; }
      flags.push(flag);
      if (dx !== 0) {
        if (Math.abs(dx) < 256) xs.push(Math.abs(dx)); else xs.push(dx & 0xFFFF);
      }
      if (dy !== 0) {
        if (Math.abs(dy) < 256) ys.push(Math.abs(dy)); else ys.push(dy & 0xFFFF);
      }
      px = p.x; py = p.y;
    }

    const out = [];
    const i16 = (v) => out.push((v >> 8) & 255, v & 255);
    const u16 = (v) => out.push((v >> 8) & 255, v & 255);
    i16(ends.length);
    i16(xMin); i16(yMin); i16(xMax); i16(yMax);
    for (const e of ends) u16(e);
    u16(0); // instructionLength
    for (const f of flags) out.push(f);
    for (const v of xs) { if (v > 255) out.push((v >> 8) & 255, v & 255); else out.push(v); }
    for (const v of ys) { if (v > 255) out.push((v >> 8) & 255, v & 255); else out.push(v); }
    return Uint8Array.from(out);
  }

  /* ------------------------------------------------------------------ *
   * Byte writer + OpenType primitives
   * ------------------------------------------------------------------ */

  class Writer {
    constructor() { this.b = []; }
    u8(v) { this.b.push(v & 255); return this; }
    i8(v) { this.b.push(v & 255); return this; }
    u16(v) { this.b.push((v >> 8) & 255, v & 255); return this; }
    i16(v) { this.b.push((v >> 8) & 255, v & 255); return this; }
    u32(v) { this.b.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255); return this; }
    i32(v) { this.b.push((v >> 24) & 255, (v >> 16) & 255, (v >> 8) & 255, v & 255); return this; }
    tag(s) { for (let i = 0; i < 4; i++) this.b.push(s.charCodeAt(i) & 255); return this; }
    bytes(a) { for (let i = 0; i < a.length; i++) this.b.push(a[i] & 255); return this; }
    pad4() { while (this.b.length % 4) this.b.push(0); return this; }
    get() { return Uint8Array.from(this.b); }
    get length() { return this.b.length; }
  }

  function cffInt(v) {
    v = Math.round(v);
    if (v >= -107 && v <= 107) return [v + 139];
    if (v >= 108 && v <= 1131) { const d = v - 108; return [247 + (d >> 8), d & 255]; }
    if (v <= -108 && v >= -1131) { const d = -v - 108; return [251 + (d >> 8), d & 255]; }
    if (v >= -32768 && v <= 32767) return [28, (v >> 8) & 255, v & 255];
    return [29, (v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
  }

  function cffInt5(v) {
    v = Math.round(v);
    return [29, (v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
  }

  function cffIndex(items) {
    const w = new Writer();
    w.u16(items.length);
    if (!items.length) return w.get();
    let total = 0;
    for (const it of items) total += it.length;
    const offSize = total + 1 < 256 ? 1 : total + 1 < 65536 ? 2 : total + 1 < 16777216 ? 3 : 4;
    w.u8(offSize);
    let off = 1;
    const writeOff = (v) => {
      if (offSize === 1) w.u8(v);
      else if (offSize === 2) w.u16(v);
      else if (offSize === 3) { w.u8((v >> 16) & 255); w.u16(v & 65535); }
      else w.u32(v);
    };
    writeOff(off);
    for (const it of items) { off += it.length; writeOff(off); }
    for (const it of items) w.bytes(it);
    return w.get();
  }

  function utf16be(str) {
    const out = [];
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      out.push((c >> 8) & 255, c & 255);
    }
    return out;
  }

  function nameTable(names) {
    // names: [{id, value}]
    const sorted = names.filter((n) => n.value != null && n.value !== "").sort((a, b) => a.id - b.id);
    const storage = [];
    let offset = 0;
    const records = [];
    for (const n of sorted) {
      const bytes = utf16be(String(n.value));
      records.push({ id: n.id, len: bytes.length, off: offset });
      storage.push(...bytes);
      offset += bytes.length;
    }
    const w = new Writer();
    w.u16(0); // format
    w.u16(records.length);
    w.u16(6 + records.length * 12);
    for (const r of records) {
      w.u16(3).u16(1).u16(0x0409).u16(r.id).u16(r.len).u16(r.off);
    }
    for (const b of storage) w.u8(b);
    return w.get();
  }

  function cmapTable(map) {
    // map: Map<codepoint, gid>
    const entries = [...map.entries()].filter(([c]) => c <= 0xFFFF).sort((a, b) => a[0] - b[0]);
    const segments = [];
    for (const [code, gid] of entries) {
      const delta = (gid - code) & 0xFFFF;
      const prev = segments[segments.length - 1];
      if (prev && code === prev.end + 1 && delta === prev.delta) {
        prev.end = code;
      } else {
        segments.push({ start: code, end: code, delta });
      }
    }
    segments.push({ start: 0xFFFF, end: 0xFFFF, delta: 1 });
    const segCount = segments.length;
    let pow = 1, sel = 0;
    while (pow * 2 <= segCount) { pow *= 2; sel++; }
    const searchRange = pow * 2;
    const entrySelector = sel;
    const rangeShift = segCount * 2 - searchRange;

    const sub = new Writer();
    sub.u16(4);
    sub.u16(0); // length patched below
    sub.u16(0);
    sub.u16(segCount * 2);
    sub.u16(searchRange);
    sub.u16(entrySelector);
    sub.u16(rangeShift);
    for (const s of segments) sub.u16(s.end);
    sub.u16(0);
    for (const s of segments) sub.u16(s.start);
    for (const s of segments) sub.u16(s.delta);
    for (let i = 0; i < segCount; i++) sub.u16(0);
    const subBytes = sub.get();
    subBytes[2] = (subBytes.length >> 8) & 255;
    subBytes[3] = subBytes.length & 255;

    const w = new Writer();
    w.u16(0); // version
    w.u16(1); // numTables
    w.u16(3).u16(1).u32(12); // Windows Unicode BMP
    w.bytes(subBytes);
    return w.get();
  }

  /* Build GSUB with single-substitution stylistic sets ss01 / ss02. */
  function gsubTable(pairs1, pairs2) {
    // pairs: [{from, to}]
    const buildLookup = (pairs) => {
      if (!pairs.length) return null;
      const sorted = pairs.slice().sort((a, b) => a.from - b.from);
      const glyphs = sorted.map((p) => p.from);
      const subs = sorted.map((p) => p.to);
      const sub = new Writer();
      sub.u16(2); // substFormat
      sub.u16(6 + subs.length * 2); // coverage offset
      sub.u16(subs.length);
      for (const s of subs) sub.u16(s);
      // Coverage format 1
      sub.u16(1).u16(glyphs.length);
      for (const g of glyphs) sub.u16(g);
      const subBytes = sub.get();
      const lk = new Writer();
      lk.u16(1); // SingleSubst
      lk.u16(0);
      lk.u16(1);
      lk.u16(8);
      lk.bytes(subBytes);
      return lk.get();
    };

    const l1 = buildLookup(pairs1);
    const l2 = buildLookup(pairs2);
    const lookups = [l1, l2].filter(Boolean);
    if (!lookups.length) return null;

    const featureIndices = [];
    if (l1) featureIndices.push(0);
    if (l2) featureIndices.push(l1 ? 1 : 0);

    // ScriptList: DFLT + latn, both referencing the same feature list.
    const langSys = () => {
      const w = new Writer();
      w.u16(0).u16(0xFFFF).u16(featureIndices.length);
      for (const i of featureIndices) w.u16(i);
      return w.get();
    };
    const scriptTable = () => {
      const ls = langSys();
      const w = new Writer();
      w.u16(4).u16(0); // defaultLangSys offset, langSysCount
      w.bytes(ls);
      return w.get();
    };
    const dflt = scriptTable();
    const latn = scriptTable();

    const scriptListW = new Writer();
    scriptListW.u16(2);
    scriptListW.tag("DFLT").u16(2 + 2 * 6);
    scriptListW.tag("latn").u16(2 + 2 * 6 + dflt.length);
    scriptListW.bytes(dflt).bytes(latn);
    const scriptList = scriptListW.get();

    // FeatureList
    const features = [];
    if (l1) features.push({ tag: "ss01", index: 0 });
    if (l2) features.push({ tag: "ss02", index: l1 ? 1 : 0 });
    const featureTables = features.map((f) => {
      const w = new Writer();
      w.u16(0).u16(1).u16(f.index);
      return w.get();
    });
    const featureListW = new Writer();
    featureListW.u16(features.length);
    let fOff = 2 + features.length * 6;
    features.forEach((f, i) => {
      featureListW.tag(f.tag).u16(fOff);
      fOff += featureTables[i].length;
    });
    for (const t of featureTables) featureListW.bytes(t);
    const featureList = featureListW.get();

    // LookupList
    const lookupListW = new Writer();
    lookupListW.u16(lookups.length);
    let lookupOff = 2 + lookups.length * 2;
    for (const l of lookups) {
      lookupListW.u16(lookupOff);
      lookupOff += l.length;
    }
    for (const l of lookups) lookupListW.bytes(l);
    const lookupList = lookupListW.get();

    const w = new Writer();
    const headerLen = 10;
    w.u16(1).u16(0);
    w.u16(headerLen);
    w.u16(headerLen + scriptList.length);
    w.u16(headerLen + scriptList.length + featureList.length);
    w.bytes(scriptList).bytes(featureList).bytes(lookupList);
    return w.get();
  }

  /* Assemble a complete sfnt file (otf or ttf). */
  function sfnt(tables, isCFF) {
    const list = Object.entries(tables)
      .filter(([, v]) => v && v.length)
      .map(([tag, data]) => ({ tag, data }))
      .sort((a, b) => (a.tag < b.tag ? -1 : a.tag > b.tag ? 1 : 0));
    const n = list.length;
    let pow = 1, sel = 0;
    while (pow * 2 <= n) { pow *= 2; sel++; }
    const header = new Writer();
    header.u32(isCFF ? 0x4F54544F : 0x00010000); // OTTO / 1.0
    header.u16(n);
    header.u16(pow * 16);
    header.u16(sel);
    header.u16(n * 16 - pow * 16);

    let offset = 12 + n * 16;
    const records = [];
    for (const t of list) {
      const padded = (t.data.length + 3) & ~3;
      records.push({ ...t, offset, padded });
      offset += padded;
    }

    const out = new Writer();
    out.bytes(header.get());
    for (const r of records) {
      out.tag(r.tag).u32(checksum(r.data)).u32(r.offset).u32(r.data.length);
    }
    const headRec = records.find((r) => r.tag === "head");
    for (const r of records) {
      out.bytes(r.data);
      for (let i = r.data.length; i < r.padded; i++) out.u8(0);
    }
    const bytes = out.get();

    if (headRec) {
      const adj = (0xB1B0AFBA - checksum(bytes)) >>> 0;
      const p = headRec.offset + 8;
      bytes[p] = (adj >>> 24) & 255;
      bytes[p + 1] = (adj >>> 16) & 255;
      bytes[p + 2] = (adj >>> 8) & 255;
      bytes[p + 3] = adj & 255;
    }
    return bytes;
  }

  function checksum(bytes) {
    let sum = 0;
    const n = bytes.length;
    for (let i = 0; i < n; i += 4) {
      const b0 = bytes[i] || 0;
      const b1 = bytes[i + 1] || 0;
      const b2 = bytes[i + 2] || 0;
      const b3 = bytes[i + 3] || 0;
      sum = (sum + ((b0 << 24) >>> 0) + (b1 << 16) + (b2 << 8) + b3) >>> 0;
    }
    return sum >>> 0;
  }

  /* ------------------------------------------------------------------ *
   * Glyph naming / unicode maps
   * ------------------------------------------------------------------ */

  const PS_NAMES = {
    " ": "space", "!": "exclam", '"': "quotedbl", "#": "numbersign", "$": "dollar",
    "%": "percent", "&": "ampersand", "'": "quoteright", "(": "parenleft", ")": "parenright",
    "*": "asterisk", "+": "plus", ",": "comma", "-": "hyphen", ".": "period", "/": "slash",
    ":": "colon", ";": "semicolon", "<": "less", "=": "equal", ">": "greater", "?": "question",
    "@": "at", "[": "bracketleft", "\\": "backslash", "]": "bracketright", "^": "asciicircum",
    "_": "underscore", "`": "grave", "{": "braceleft", "|": "bar", "}": "braceright",
    "~": "asciitilde", "¡": "exclamdown", "°": "degree", "¿": "questiondown", "×": "multiply",
    "ß": "germandbls", "æ": "ae", "Æ": "AE", "œ": "oe", "Œ": "OE", "ñ": "ntilde", "Ñ": "Ntilde",
    "ç": "ccedilla", "Ç": "Ccedilla", "´": "acute", "¨": "dieresis", "¸": "cedilla",
    "−": "minus", "–": "endash", "—": "emdash", "…": "ellipsis", "€": "Euro",
    "«": "guillemotleft", "»": "guillemotright", "’": "quoteright", "‘": "quoteleft",
    "“": "quoteleft", "”": "quotedblright",
  };

  function glyphNameFor(ch) {
    if (PS_NAMES[ch]) return PS_NAMES[ch];
    if (/^[A-Za-z]$/.test(ch)) return ch;
    if (/^[0-9]$/.test(ch)) return ch;
    const cp = ch.codePointAt(0);
    return "uni" + cp.toString(16).toUpperCase().padStart(4, "0");
  }

  const MARK_CHARS = { acute: "´", grave: "`", circ: "^", diaer: "¨", tilde: "~", cedil: "¸" };

  const ACCENT_COMPOSITES = (() => {
    const out = {};
    const add = (base, mark, chars) => {
      for (const ch of chars) out[ch] = [base, MARK_CHARS[mark]];
    };
    add("A", "acute", "Á");
    add("E", "acute", "É");
    add("I", "acute", "Í");
    add("O", "acute", "Ó");
    add("U", "acute", "Ú");
    add("Y", "acute", "Ý");
    add("a", "acute", "á");
    add("e", "acute", "é");
    add("i", "acute", "í");
    add("o", "acute", "ó");
    add("u", "acute", "ú");
    add("y", "acute", "ý");
    add("A", "grave", "À");
    add("E", "grave", "È");
    add("I", "grave", "Ì");
    add("O", "grave", "Ò");
    add("U", "grave", "Ù");
    add("a", "grave", "à");
    add("e", "grave", "è");
    add("i", "grave", "ì");
    add("o", "grave", "ò");
    add("u", "grave", "ù");
    add("A", "circ", "Â");
    add("E", "circ", "Ê");
    add("I", "circ", "Î");
    add("O", "circ", "Ô");
    add("U", "circ", "Û");
    add("a", "circ", "â");
    add("e", "circ", "ê");
    add("i", "circ", "î");
    add("o", "circ", "ô");
    add("u", "circ", "û");
    add("A", "diaer", "Ä");
    add("E", "diaer", "Ë");
    add("I", "diaer", "Ï");
    add("O", "diaer", "Ö");
    add("U", "diaer", "Ü");
    add("Y", "diaer", "Ÿ");
    add("a", "diaer", "ä");
    add("e", "diaer", "ë");
    add("i", "diaer", "ï");
    add("o", "diaer", "ö");
    add("u", "diaer", "ü");
    add("y", "diaer", "ÿ");
    add("A", "tilde", "Ã");
    add("N", "tilde", "Ñ");
    add("O", "tilde", "Õ");
    add("a", "tilde", "ã");
    add("n", "tilde", "ñ");
    add("o", "tilde", "õ");
    add("C", "cedil", "Ç");
    add("c", "cedil", "ç");
    return out;
  })();

  const EXTRA_CMAP = {
    "\u00A0": " ",
    "\u2018": "’",
    "\u2019": "’",
    "\u201C": "”",
    "\u201D": "”",
    "\u2013": "—",
    "\u2212": "−",
    "\u0301": "´",
    "\u0300": "`",
    "\u0302": "^",
    "\u0308": "¨",
    "\u0303": "~",
    "\u0327": "¸",
  };

  /* ------------------------------------------------------------------ *
   * Project preparation
   * ------------------------------------------------------------------ */

  function normalizeProject(project) {
    const p = project && typeof project === "object" ? project : {};
    const canvas = Object.assign(
      { width: 560, height: 640, baseline: 470, capTop: 140, xHeight: 300, descender: 560 },
      p.canvas || {}
    );
    const settings = Object.assign({ smooth: 3, weight: 15 }, p.settings || {});
    const font = Object.assign({ name: "Untitled Type", tracking: 0, wordSpace: 0 }, p.font || {});
    let weights = Array.isArray(font.weights) ? font.weights : [];
    if (!weights.length) weights = [{ key: "r", style: "Regular", wclass: 400, mult: 1, pct: settings.weight }];
    weights = weights
      .filter((w) => w && typeof w.style === "string")
      .map((w) => ({
        key: String(w.key || "r"),
        style: w.style,
        wclass: parseInt(w.wclass, 10) || 400,
        pct: clamp(parseFloat(w.pct), 6, 40) || settings.weight,
      }));
    return {
      canvas,
      settings,
      font,
      weights,
      glyphs: p.glyphs && typeof p.glyphs === "object" ? p.glyphs : {},
      meta: p.meta || {},
    };
  }

  function cleanVariants(glyph) {
    const variants = glyph && Array.isArray(glyph.variants) ? glyph.variants : [];
    const validPoints = (s) => s.filter((pt) => Array.isArray(pt) && isFinite(pt[0]) && isFinite(pt[1])).map((pt) => [+pt[0], +pt[1]]);
    return variants.map((v) => {
      const strokes = (v && Array.isArray(v.strokes) ? v.strokes : [])
        .filter((s) => Array.isArray(s) && s.length).map(validPoints).filter((s) => s.length);
      const fills = (v && Array.isArray(v.fills) ? v.fills : [])
        .filter((c) => Array.isArray(c) && c.length).map(validPoints).filter((c) => c.length >= 3);
      return { strokes, fills };
    });
  }

  function defaultRasterize(strokes, opts) {
    return rasterizeStrokes(strokes, opts);
  }

  /* Strip the dot from i / j before stacking an accent above. */
  function withoutDots(contours, xHeightUnits) {
    if (contours.length < 2) return contours;
    const kept = [];
    for (const c of contours) {
      const b = bboxOf([c]);
      const small = b.width < 160 && b.height < 160;
      const high = b.yMin > xHeightUnits + 20;
      if (small && high) continue;
      kept.push(c);
    }
    return kept.length ? kept : contours;
  }

  /* Build the full set of glyph definitions for one weight. */
  async function prepareGlyphs(project, weight, opts) {
    const canvas = project.canvas;
    const scale = CAP_HEIGHT / Math.max(40, canvas.baseline - canvas.capTop);
    const tracking = parseInt(project.font.tracking, 10) || 0;
    const wordSpace = parseInt(project.font.wordSpace, 10) || 0;
    const bearing = BEARING;
    const rasterize = opts.rasterize || defaultRasterize;
    const smooth = project.settings.smooth || 0;
    const xHeightUnits = (canvas.baseline - canvas.xHeight) * scale;

    const brush = (weight.pct / 100) * (canvas.baseline - canvas.capTop) * scale;
    const chars = Object.keys(project.glyphs);
    const raw = new Map(); // char -> { variants: [{contours, adv}] }

    let total = chars.length;
    let done = 0;
    for (const ch of chars) {
      const variants = cleanVariants(project.glyphs[ch]);
      if (!variants.length) continue;
      const built = [];
      for (let vi = 0; vi < variants.length; vi++) {
        const variant = variants[vi];
        const result = variant.strokes.length
          ? await rasterize(variant.strokes, { scale, baseline: canvas.baseline, brush, smooth })
          : { contours: [] };
        const fillContours = [];
        for (const c of variant.fills) {
          const mapped = c.map((p) => [p[0] * scale, (canvas.baseline - p[1]) * scale]);
          const simp = simplify(mapped, 1.0);
          if (simp.length >= 3 && Math.abs(signedArea(simp)) > 8) fillContours.push(simp);
        }
        const all = (result && result.contours ? result.contours : []).concat(fillContours);
        if (all.length) {
          const box = bboxOf(all);
          const dx = bearing - box.xMin;
          const contours = translateContours(all, dx, 0);
          const b2 = bboxOf(contours);
          const adv = Math.max(40, Math.round(b2.xMax + bearing + tracking));
          built.push({ contours, adv });
        } else {
          built.push(null);
        }
      }
      if (built.some(Boolean)) raw.set(ch, { variants: built });
      done++;
      if (opts.onProgress) opts.onProgress(done / Math.max(1, total), ch);
      if (opts.yieldEvery !== false && done % 3 === 0) await nextTick();
      if (opts.cancelled && opts.cancelled()) throw new Error("cancelled");
    }

    // Glyph records: { name, contours, adv, char? }
    const records = [];
    const byChar = new Map(); // char -> { gid (set later), variants }
    const addRecord = (rec) => {
      rec.gid = records.length;
      records.push(rec);
      return rec;
    };

    addRecord({ name: ".notdef", contours: [], adv: Math.round(500 + tracking * 0.5) });
    addRecord({ name: "space", contours: [], adv: Math.max(80, Math.round(SPACE_WIDTH + wordSpace)), char: " " });

    // Base characters in project order.
    for (const ch of chars) {
      const entry = raw.get(ch);
      if (!entry) continue;
      const base = entry.variants[0];
      if (!base) continue;
      const rec = addRecord({
        name: uniqueName(records, glyphNameFor(ch)),
        contours: base.contours,
        adv: base.adv,
        char: ch,
        variants: entry.variants,
      });
      byChar.set(ch, rec);
    }

    // Composite accented letters.
    for (const ch of Object.keys(ACCENT_COMPOSITES)) {
      if (byChar.has(ch)) continue;
      const [baseChar, markChar] = ACCENT_COMPOSITES[ch];
      const base = byChar.get(baseChar);
      if (!base) continue;
      const mark = byChar.get(markChar);
      if (!mark) {
        // Graceful fallback: map the accented code point to the base shape.
        base.extraCodes = base.extraCodes || [];
        base.extraCodes.push(ch.codePointAt(0));
        continue;
      }
      let baseContours = base.contours;
      if (baseChar === "i" || baseChar === "j") baseContours = withoutDots(baseContours, xHeightUnits);
      const bb = bboxOf(baseContours);
      const mb = bboxOf(mark.contours);
      const dx = (bb.xMin + bb.xMax) / 2 - (mb.xMin + mb.xMax) / 2;
      const dy = bb.yMax + DEFAULT_GAP - mb.yMin;
      const contours = mergeContours(baseContours, translateContours(mark.contours, dx, dy));
      const rec = addRecord({
        name: uniqueName(records, "uni" + ch.codePointAt(0).toString(16).toUpperCase().padStart(4, "0")),
        contours,
        adv: base.adv,
        char: ch,
        composed: true,
      });
      byChar.set(ch, rec);
    }

    // Alternate glyphs (variants 2 and 3) for GSUB ss01 / ss02.
    const altPairs = [[], []];
    for (const [ch, rec] of byChar) {
      if (rec.composed || ch === " ") continue;
      for (let vi = 1; vi < 3; vi++) {
        const v = rec.variants && rec.variants[vi];
        if (!v) continue;
        const alt = addRecord({
          name: uniqueName(records, rec.name + ".alt" + vi),
          contours: v.contours,
          adv: rec.adv,
          altOf: rec.gid,
        });
        altPairs[vi - 1].push({ from: rec.gid, to: alt.gid });
      }
    }

    return { records, byChar, altPairs, scale, brush, tracking };
  }

  function uniqueName(records, base) {
    let name = base;
    let i = 2;
    const used = new Set(records.map((r) => r.name));
    while (used.has(name)) name = base + "." + i++;
    return name;
  }

  const nextTick = () => new Promise((r) => (typeof setTimeout !== "undefined" ? setTimeout(r, 0) : r()));

  /* ------------------------------------------------------------------ *
   * OpenType table assembly
   * ------------------------------------------------------------------ */

  function familyFromName(name) {
    const s = String(name || "Untitled Type").replace(/[\u0000-\u001f]/g, "").trim();
    return s || "Untitled Type";
  }

  function psName(family, style) {
    const clean = (s) => s.normalize("NFKD").replace(/[^A-Za-z0-9-]/g, "");
    const f = clean(family) || "UntitledType";
    const s = clean(style) || "Regular";
    return f + "-" + s;
  }

  function fileStem(family) {
    return String(family).normalize("NFKD").replace(/[^A-Za-z0-9]/g, "") || "UntitledType";
  }

  function commonMetrics(records, project) {
    let xMin = 0, yMin = 0, xMax = 0, yMax = 0;
    for (const r of records) {
      if (!r.contours.length) continue;
      const b = bboxOf(r.contours);
      xMin = Math.min(xMin, Math.floor(b.xMin));
      yMin = Math.min(yMin, Math.floor(b.yMin));
      xMax = Math.max(xMax, Math.ceil(b.xMax));
      yMax = Math.max(yMax, Math.ceil(b.yMax));
    }
    const scale = CAP_HEIGHT / Math.max(40, project.canvas.baseline - project.canvas.capTop);
    const xHeight = Math.round((project.canvas.baseline - project.canvas.xHeight) * scale);
    return { xMin, yMin, xMax, yMax, xHeight };
  }

  function makeTables(records, meta, project, flavour) {
    const isCFF = flavour === "otf";
    const numGlyphs = records.length;
    const metrics = commonMetrics(records, project);
    const family = familyFromName(meta.family);
    const style = meta.style || "Regular";
    const fullName = style === "Regular" ? family : family + " " + style;
    const familyPS = psName(family, style);
    const ascender = Math.max(850, metrics.yMax + 30);
    const descender = Math.min(-220, metrics.yMin - 30);
    const lineGap = 80;

    // Advances / side bearings
    const advances = records.map((r) => Math.max(0, Math.min(4000, Math.round(r.adv || 0))));
    const lsbs = records.map((r) => {
      if (!r.contours.length) return 0;
      return Math.round(bboxOf(r.contours).xMin);
    });

    // Per-glyph oriented contours
    const contourSets = records.map((r) => {
      if (!r.contours.length) return [];
      return orientContours(r.contours, isCFF ? "cff" : "ttf");
    });

    const tables = {};

    if (isCFF) {
      const charstrings = records.map((r, i) => cffCharstring(contourSets[i], advances[i]));
      const glyphNames = records.map((r) => r.name);
      // Custom strings: glyph names first, then metadata strings.
      const strings = glyphNames.slice();
      const metaSids = {};
      const metaStrings = {
        version: "Version 1.000",
        notice: meta.copyright || "Created with Letterloom",
        full: fullName,
        family,
        weight: style,
      };
      for (const [k, v] of Object.entries(metaStrings)) {
        metaSids[k] = 391 + strings.length;
        strings.push(v);
      }
      const charset = new Writer();
      charset.u8(0);
      for (let i = 1; i < records.length; i++) charset.u16(391 + i);
      const charsetBytes = charset.get();
      const charStringsBytes = cffIndex(charstrings);
      const ascii = (s) => Array.from(String(s).normalize("NFKD"), (c) => (c.charCodeAt(0) < 128 ? c.charCodeAt(0) : 63));
      const stringIndexBytes = cffIndex(strings.map((s) => Uint8Array.from(ascii(s))));
      const nameBytes = cffIndex([Uint8Array.from(ascii(familyPS))]);
      const privateBytes = Uint8Array.from([139, 20, 139, 21]);
      const fontBox = [
        metrics.xMin,
        Math.min(metrics.yMin, descender),
        metrics.xMax,
        Math.max(metrics.yMax, ascender),
      ];

      const topDictLenFixed = (() => {
        const tmp = buildTopDict({ charset: 0, charStrings: 0, privateOffset: 0, privateSize: privateBytes.length, metaSids, bbox: fontBox });
        return tmp.length;
      })();
      const headerLen = 4;
      const topIndexLen = 5 + topDictLenFixed; // INDEX: count+offSize+2 offsets + data
      const stringIndexLen = stringIndexBytes.length;
      const globalSubrLen = 2;
      const charsetOffset = headerLen + nameBytes.length + topIndexLen + stringIndexLen + globalSubrLen;
      const charStringsOffset = charsetOffset + charsetBytes.length;
      const privateOffset = charStringsOffset + charStringsBytes.length;

      const topDict = buildTopDict({
        charset: charsetOffset,
        charStrings: charStringsOffset,
        privateOffset,
        privateSize: privateBytes.length,
        metaSids,
      });
      const topIndex = cffIndex([topDict]);

      const cff = new Writer();
      cff.u8(1).u8(0).u8(4).u8(4);
      cff.bytes(nameBytes);
      cff.bytes(topIndex);
      cff.bytes(stringIndexBytes);
      cff.u16(0); // Global Subr INDEX
      cff.bytes(charsetBytes);
      cff.bytes(charStringsBytes);
      cff.bytes(privateBytes);
      tables["CFF "] = cff.get();
    } else {
      const glyphs = contourSets.map((cs) => ttfGlyphData(cs));
      let maxPoints = 0, maxContours = 0;
      for (const cs of contourSets) {
        let pts = 0;
        for (const c of cs) pts += c.length * 2;
        maxPoints = Math.max(maxPoints, pts);
        maxContours = Math.max(maxContours, cs.length);
      }
      const glyf = new Writer();
      const offsets = [0];
      for (const g of glyphs) {
        glyf.bytes(g);
        offsets.push(glyf.length);
      }
      tables.glyf = glyf.get();
      const loca = new Writer();
      for (const o of offsets) loca.u32(o);
      tables.loca = loca.get();
      tables.maxp = new Writer()
        .u32(0x00010000).u16(numGlyphs)
        .u16(maxPoints).u16(maxContours)
        .u16(0).u16(0).u16(2).u16(0).u16(0).u16(0)
        .u16(0).u16(0).u16(0).u16(0).u16(0).get();
    }

    if (isCFF) {
      tables.maxp = new Writer().u32(0x00005000).u16(numGlyphs).get();
    }

    // head
    const now = BigInt(Math.floor(Date.now() / 1000) + 2082844800);
    const created = now;
    const head = new Writer();
    head.u32(0x00010000).u32(0x00010000).u32(0).u32(0x5F0F3CF5);
    head.u16(0x000B); // flags: baseline at y=0, lsb at x=0, instructions may depend on ppem
    head.u16(UPM);
    head.u32(Number(created >> 32n)).u32(Number(created & 0xFFFFFFFFn));
    head.u32(Number(created >> 32n)).u32(Number(created & 0xFFFFFFFFn));
    head.i16(metrics.xMin).i16(metrics.yMin).i16(metrics.xMax).i16(metrics.yMax);
    head.u16(meta.wclass >= 700 ? 1 : 0);
    head.u16(8);
    head.i16(2);
    head.i16(isCFF ? 0 : 1);
    head.i16(0);
    tables.head = head.get();

    // hhea
    const advanceMax = Math.max(...advances);
    let minLsb = 0, minRsb = 0, maxExtent = 0;
    records.forEach((r, i) => {
      const lsb = lsbs[i];
      const rsb = advances[i] - lsb - (r.contours.length ? bboxOf(r.contours).width : 0);
      minLsb = Math.min(minLsb, lsb);
      minRsb = Math.min(minRsb, rsb);
      maxExtent = Math.max(maxExtent, lsb + (r.contours.length ? bboxOf(r.contours).width : 0));
    });
    tables.hhea = new Writer()
      .u32(0x00010000).i16(ascender).i16(descender).i16(lineGap)
      .u16(advanceMax).i16(minLsb).i16(minRsb).i16(maxExtent)
      .i16(1).i16(0).i16(0)
      .i16(0).i16(0).i16(0).i16(0)
      .i16(0).u16(numGlyphs).get();

    // hmtx
    const hmtx = new Writer();
    records.forEach((r, i) => hmtx.u16(advances[i]).i16(lsbs[i]));
    tables.hmtx = hmtx.get();

    // cmap
    const cmap = new Map();
    for (const r of records) {
      if (r.char) {
        const code = r.char.codePointAt(0);
        if (!cmap.has(code)) cmap.set(code, r.gid);
      }
      if (r.extraCodes) {
        for (const code of r.extraCodes) if (!cmap.has(code)) cmap.set(code, r.gid);
      }
    }
    // Compatibility mappings.
    for (const [from, to] of Object.entries(EXTRA_CMAP)) {
      const target = records.find((r) => r.char === to);
      if (target) cmap.set(from.codePointAt(0), target.gid);
    }
    tables.cmap = cmapTable(cmap);

    // OS/2
    const avgAdv = Math.round(advances.reduce((a, b) => a + b, 0) / Math.max(1, advances.length));
    const codes = [...cmap.keys()].sort((a, b) => a - b);
    const first = codes.length ? Math.min(0x20, codes[0]) : 0x20;
    const last = codes.length ? codes[codes.length - 1] : 0x7E;
    const os2 = new Writer();
    os2.u16(4);
    os2.i16(avgAdv);
    os2.u16(meta.wclass);
    os2.u16(5);
    os2.u16(0);
    os2.i16(650).i16(600).i16(0).i16(75).i16(650).i16(600).i16(0).i16(350);
    os2.i16(50).i16(300).i16(0);
    for (let i = 0; i < 10; i++) os2.u8(0);
    os2.u32(0x7).u32(0).u32(0).u32(0);
    os2.tag("LLOO");
    let fs = 0x80; // USE_TYPO_METRICS
    if (meta.wclass >= 700) fs |= 0x20; else fs |= 0x40;
    os2.u16(fs);
    os2.u16(first).u16(last);
    os2.i16(ascender).i16(descender).i16(lineGap);
    os2.u16(Math.max(900, metrics.yMax + 50)).u16(Math.max(300, -Math.min(metrics.yMin, descender) + 50));
    os2.u32(1).u32(0);
    os2.i16(Math.max(0, metrics.xHeight)).i16(CAP_HEIGHT);
    os2.u16(0).u16(32).u16(2);
    tables["OS/2"] = os2.get();

    // post
    tables.post = new Writer()
      .u32(0x00030000).u32(0).i16(-100).i16(50)
      .u32(0).u32(0).u32(0).u32(0).u32(0).get();

    // name
    const copyright = meta.copyright || "Generated with Letterloom.";
    const license = meta.license || "This font is free to use, modify and redistribute.";
    const licenseUrl = meta.licenseUrl || "";
    tables.name = nameTable([
      { id: 0, value: copyright },
      { id: 1, value: family },
      { id: 2, value: style },
      { id: 3, value: familyPS + ";1.000" },
      { id: 4, value: fullName },
      { id: 5, value: "Version 1.000" },
      { id: 6, value: familyPS },
      { id: 13, value: license },
      { id: 14, value: licenseUrl },
      { id: 16, value: family },
      { id: 17, value: style },
    ]);

    if (meta.altPairs) {
      const gsub = gsubTable(meta.altPairs[0] || [], meta.altPairs[1] || []);
      if (gsub) tables.GSUB = gsub;
    }

    return sfnt(tables, isCFF);
  }

  function buildTopDict(o) {
    const w = [];
    const add = (arr) => { for (const b of arr) w.push(b); };
    const sids = o.metaSids;
    if (sids.version != null) { add(cffInt(sids.version)); w.push(0); }
    if (sids.notice != null) { add(cffInt(sids.notice)); w.push(1); }
    if (sids.full != null) { add(cffInt(sids.full)); w.push(2); }
    if (sids.family != null) { add(cffInt(sids.family)); w.push(3); }
    if (sids.weight != null) { add(cffInt(sids.weight)); w.push(4); }
    // FontBBox
    const box = o.bbox || [0, -250, 1000, 900];
    for (const v of box) add(cffInt5(v));
    w.push(5);
    add(cffInt5(o.charset)); w.push(15);
    add(cffInt(0)); w.push(16);
    add(cffInt5(o.charStrings)); w.push(17);
    add(cffInt5(o.privateSize)); add(cffInt5(o.privateOffset)); w.push(18);
    return Uint8Array.from(w);
  }

  /* ------------------------------------------------------------------ *
   * ZIP (stored, no compression)
   * ------------------------------------------------------------------ */

  let CRC_TABLE = null;
  function crc32(bytes) {
    if (!CRC_TABLE) {
      CRC_TABLE = new Uint32Array(256);
      for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
        CRC_TABLE[n] = c >>> 0;
      }
    }
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function zip(files) {
    const now = new Date();
    const dosTime = ((now.getHours() & 31) << 11) | ((now.getMinutes() & 63) << 5) | ((now.getSeconds() >> 1) & 31);
    const dosDate = (((now.getFullYear() - 1980) & 127) << 9) | (((now.getMonth() + 1) & 15) << 5) | (now.getDate() & 31);
    const chunks = [];
    const central = [];
    let offset = 0;

    // ZIP uses little-endian fields, unlike sfnt.
    const le = (v, n) => {
      const out = [];
      for (let i = 0; i < n; i++) out.push((Math.floor(v / Math.pow(256, i))) & 255);
      return out;
    };
    const u16 = (v) => le(v, 2);
    const u32 = (v) => le(v >>> 0, 4);

    for (const f of files) {
      const name = Uint8Array.from(f.name.split("").map((c) => c.charCodeAt(0) & 255));
      const data = f.data;
      const crc = crc32(data);
      const header = [].concat(
        u32(0x04034B50), u16(20), u16(0x0800), u16(0), u16(dosTime), u16(dosDate),
        u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0)
      );
      const local = Uint8Array.from(header);
      chunks.push(local, name, data);
      central.push({ name, crc, size: data.length, offset });
      offset += local.length + name.length + data.length;
    }

    const cenStart = offset;
    const cenChunks = [];
    for (const c of central) {
      const header = [].concat(
        u32(0x02014B50), u16(20), u16(20), u16(0x0800), u16(0), u16(dosTime), u16(dosDate),
        u32(c.crc), u32(c.size), u32(c.size), u16(c.name.length), u16(0), u16(0), u16(0),
        u16(0), u32(0), u32(c.offset)
      );
      const h = Uint8Array.from(header);
      cenChunks.push(h, c.name);
      offset += h.length + c.name.length;
    }
    const eocd = Uint8Array.from([].concat(
      u32(0x06054B50), u16(0), u16(0), u16(files.length), u16(files.length),
      u32(offset - cenStart), u32(cenStart), u16(0)
    ));

    let total = 0;
    for (const c of chunks) total += c.length;
    for (const c of cenChunks) total += c.length;
    total += eocd.length;
    const out = new Uint8Array(total);
    let p = 0;
    for (const c of chunks) { out.set(c, p); p += c.length; }
    for (const c of cenChunks) { out.set(c, p); p += c.length; }
    out.set(eocd, p);
    return out;
  }

  /* ------------------------------------------------------------------ *
   * Public API
   * ------------------------------------------------------------------ */

  async function build(project, opts) {
    opts = opts || {};
    const p = normalizeProject(project);
    const family = familyFromName(p.font.name);
    const files = [];
    const report = [];
    const totalWeights = p.weights.length;

    if (!Object.keys(p.glyphs).length) throw new Error("No glyphs to export.");

    for (let wi = 0; wi < totalWeights; wi++) {
      const weight = p.weights[wi];
      if (opts.cancelled && opts.cancelled()) throw new Error("cancelled");
      const progressBase = wi / totalWeights;
      const progressSpan = 1 / totalWeights;
      const prepared = await prepareGlyphs(p, weight, {
        rasterize: opts.rasterize,
        smooth: p.settings.smooth,
        yieldEvery: opts.yieldEvery,
        cancelled: opts.cancelled,
        onProgress: (frac, ch) => {
          if (opts.onProgress) opts.onProgress(progressBase + frac * progressSpan * 0.86, weight.style + " · " + ch);
        },
      });

      if (prepared.records.length <= 2) {
        report.push("No drawable glyphs for " + weight.style + ".");
        continue;
      }

      const altPairs = prepared.altPairs.some((a) => a.length) ? prepared.altPairs : null;
      const metaBase = {
        family,
        style: weight.style,
        wclass: weight.wclass,
        copyright: p.meta.copyright,
        license: p.meta.license,
        licenseUrl: p.meta.licenseUrl,
        altPairs,
      };
      if (opts.onProgress) opts.onProgress(progressBase + progressSpan * 0.9, weight.style + " · outlines");
      await nextTick();
      const otf = makeTables(prepared.records, metaBase, p, "otf");
      if (opts.cancelled && opts.cancelled()) throw new Error("cancelled");
      if (opts.onProgress) opts.onProgress(progressBase + progressSpan * 0.95, weight.style + " · TrueType");
      await nextTick();
      const ttf = makeTables(prepared.records, metaBase, p, "ttf");
      const stem = fileStem(family);
      const suffix = weight.style === "Regular" ? "" : " " + weight.style;
      files.push({ name: stem + suffix + ".otf", data: otf });
      files.push({ name: stem + suffix + ".ttf", data: ttf });
      if (opts.onProgress) opts.onProgress(progressBase + progressSpan, weight.style + " · done");
      await nextTick();
    }

    if (!files.length) throw new Error("No fonts were produced.");
    files.push({
      name: "README.txt",
      data: Uint8Array.from(
        (
          family + "\n" +
          "Generated with Letterloom — " + (p.meta.url || "https://github.com/arslanahmedawan/letterloom") + "\n\n" +
          "Files: " + files.map((f) => f.name).join(", ") + "\n" +
          "Install: open the .otf or .ttf file and choose \"Install\".\n" +
          "Variants: if you drew alternate letters, they are available as the\n" +
          "OpenType stylistic sets ss01 and ss02.\n\n" +
          "License: " + (p.meta.license || "GPL-3.0-or-later") + "\n"
        ).split("").map((c) => c.charCodeAt(0) & 255)
      ),
    });

    return {
      files,
      zip: zip(files),
      report,
      family: fileStem(family),
      count: files.length,
    };
  }

  return {
    version: "1.0.0",
    build,
    // Exposed for tests and advanced integrations.
    _internal: {
      normalizeProject,
      prepareGlyphs,
      makeTables,
      sfnt,
      checksum,
      zip,
      traceMask,
      simplify,
      smoothStroke,
      rasterizeStrokes,
      cffCharstring,
      ttfGlyphData,
      ACCENT_COMPOSITES,
    },
  };
});
