const fs = require("fs");
const path = require("path");
const FF = require("../js/fontbuild.js");

const out = path.join(process.env.TEMP || ".", "letterloom-test");
fs.mkdirSync(out, { recursive: true });

function circle(cx, cy, r, n = 24) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}
function rect(x, y, w, h) {
  return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
}

// Mock rasterizer: turns each stroke into a circle (tests table assembly, not tracing).
const rasterize = async (strokes) => {
  const contours = [];
  for (const s of strokes) {
    if (!s.length) continue;
    const b = s.reduce((a, p) => [a[0] + p[0], a[1] + p[1]], [0, 0]);
    const cx = (b[0] / s.length) * 2.12;
    const cy = (470 - b[1] / s.length) * 2.12;
    contours.push(circle(cx, cy, 160));
    contours.push(rect(cx - 120, cy - 120, 80, 80));
  }
  return { contours };
};

const glyphs = {};
for (const ch of ["A", "B", "C", "a", "i", "acute", "´", "Ù", "œ"]) {
  const key = ch === "acute" ? "´" : ch;
  glyphs[key] = {
    variants: [
      { strokes: [[[200, 200], [250, 300], [300, 400]]] },
      { strokes: [[[220, 200], [260, 300], [300, 420]]] },
      { strokes: [[[180, 200], [240, 300], [310, 410]]] },
    ],
  };
}

const project = {
  format: "letterloom-project/1",
  canvas: { width: 560, height: 640, baseline: 470, capTop: 140, xHeight: 300, descender: 560 },
  settings: { smooth: 3, weight: 15 },
  font: {
    name: "Test Loom",
    tracking: 0,
    wordSpace: 0,
    weights: [
      { key: "r", style: "Regular", wclass: 400, pct: 15 },
      { key: "b", style: "Bold", wclass: 700, pct: 21 },
    ],
  },
  glyphs,
  meta: { copyright: "Test copyright" },
};

FF.build(project, {
  rasterize,
  onProgress: (f, m) => { if (Math.round(f * 100) % 25 === 0) console.log("progress", (f * 100).toFixed(0), m); },
}).then((res) => {
  console.log("built", res.files.map((f) => f.name + ":" + f.data.length).join(" "));
  for (const f of res.files) {
    if (f.name.endsWith(".otf") || f.name.endsWith(".ttf")) {
      fs.writeFileSync(path.join(out, f.name), f.data);
    }
  }
  fs.writeFileSync(path.join(out, "out.zip"), res.zip);
  for (const w of ["Regular", "Bold"]) {
    for (const ext of ["otf", "ttf"]) {
      const file = path.join(out, "TestLoom" + (w === "Regular" ? "" : " " + w) + "." + ext);
      if (fs.existsSync(file)) console.log("WROTE", file, fs.statSync(file).size);
    }
  }
}).catch((e) => { console.error("FAIL", e); process.exit(1); });
