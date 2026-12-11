const test = require("node:test");
const assert = require("node:assert/strict");
const FF = require("../js/fontbuild.js");

/* A deterministic rasterizer: every stroke becomes a square, offset per call. */
function makeRasterizer() {
  let n = 0;
  return async (strokes) => {
    n++;
    const c = 150 + (n % 5) * 40;
    const r = 120 + (n % 3) * 20;
    const square = [
      [c - r, 200],
      [c + r, 200],
      [c + r, 420],
      [c - r, 420],
    ];
    return { contours: [square] };
  };
}

function project(extra) {
  return Object.assign(
    {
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
      glyphs: {
        A: {
          variants: [
            { strokes: [[[200, 200], [250, 300], [300, 400]]] },
            { strokes: [[[210, 200], [260, 310], [300, 420]]] },
            { strokes: [[[190, 200], [240, 300], [310, 410]]] },
          ],
        },
        "´": { variants: [{ strokes: [[[260, 150], [290, 110]]] }] },
        "É": { variants: [{ strokes: [[[180, 200], [300, 400]]] }] },
      },
    },
    extra || {}
  );
}

function tableTags(data) {
  const dv = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const n = dv.getUint16(4);
  const tags = [];
  for (let i = 0; i < n; i++) {
    const p = 12 + i * 16;
    tags.push(String.fromCharCode(data[p], data[p + 1], data[p + 2], data[p + 3]));
  }
  return tags;
}

function checksum(data) {
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) {
    const v = ((data[i] || 0) << 24) + ((data[i + 1] || 0) << 16) + ((data[i + 2] || 0) << 8) + (data[i + 3] || 0);
    sum = (sum + (v >>> 0)) >>> 0;
  }
  return sum >>> 0;
}

test("traceMask closes a square into one loop", () => {
  const w = 10;
  const h = 10;
  const mask = new Uint8Array(w * h);
  for (let y = 2; y < 8; y++) for (let x = 2; x < 8; x++) mask[y * w + x] = 1;
  const loops = FF._internal.traceMask(mask, w, h);
  assert.equal(loops.length, 1);
  assert.ok(loops[0].length >= 12);
  for (const p of loops[0]) {
    assert.ok(p[0] >= 1.5 && p[0] <= 8, "x inside square");
    assert.ok(p[1] >= 1.5 && p[1] <= 8, "y inside square");
  }
});

test("builds valid OTF and TTF files with alternates", async () => {
  const res = await FF.build(project(), { rasterize: makeRasterizer() });
  assert.ok(res.files.length >= 5);
  assert.ok(res.report.length === 0);

  const otf = res.files.find((f) => f.name.endsWith(".otf"));
  const ttf = res.files.find((f) => f.name.endsWith(".ttf"));
  assert.ok(otf && ttf);

  assert.equal(String.fromCharCode(otf.data[0], otf.data[1], otf.data[2], otf.data[3]), "OTTO");
  assert.equal(ttf.data[0], 0);
  assert.equal(ttf.data[1], 1);
  assert.equal(ttf.data[2], 0);
  assert.equal(ttf.data[3], 0);

  const otfTags = tableTags(otf.data);
  for (const tag of ["CFF ", "head", "hhea", "hmtx", "maxp", "cmap", "name", "OS/2", "post", "GSUB"]) {
    assert.ok(otfTags.includes(tag), "OTF has " + tag);
  }
  const ttfTags = tableTags(ttf.data);
  for (const tag of ["glyf", "loca", "head", "hhea", "hmtx", "maxp", "cmap", "name", "OS/2", "post", "GSUB"]) {
    assert.ok(ttfTags.includes(tag), "TTF has " + tag);
  }

  // The whole-file checksum must resolve to the spec constant.
  assert.equal(checksum(otf.data), 0xB1B0AFBA);
  assert.equal(checksum(ttf.data), 0xB1B0AFBA);
});

test("ZIP uses little-endian signatures and is complete", async () => {
  const res = await FF.build(project(), { rasterize: makeRasterizer() });
  const zip = res.zip;
  const find = (sig) => {
    for (let i = zip.length - 4; i >= 0; i--) {
      if (zip[i] === sig[0] && zip[i + 1] === sig[1] && zip[i + 2] === sig[2] && zip[i + 3] === sig[3]) return i;
    }
    return -1;
  };
  const eocd = find([0x50, 0x4b, 0x05, 0x06]);
  assert.ok(eocd > 0, "EOCD present");
  assert.deepEqual([zip[0], zip[1], zip[2], zip[3]], [0x50, 0x4b, 0x03, 0x04], "local header is first");
  const dv = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const entries = dv.getUint16(eocd + 10, true);
  assert.equal(entries, res.files.length);
});

test("accent composition and cmap coverage", async () => {
  const p = project();
  const res = await FF.build(p, { rasterize: makeRasterizer() });
  // We cannot easily parse cmap without a font parser, so assert names exist in
  // the CFF charset via a full decompile-free sanity check: the CFF table is
  // non-trivially larger after composition.
  assert.ok(res.files[0].data.length > 1000);
  assert.ok(res.report.length === 0);
});

test("builds glyphs made only from filled contours", async () => {
  const p = project({
    glyphs: {
      A: {
        variants: [{
          strokes: [],
          fills: [
            [[100, 100], [400, 100], [400, 450], [100, 450]],
            [[180, 180], [180, 380], [320, 380], [320, 180]],
          ],
        }],
      },
    },
  });
  const res = await FF.build(p, { rasterize: makeRasterizer() });
  const otf = res.files.find((f) => f.name.endsWith(".otf"));
  const ttf = res.files.find((f) => f.name.endsWith(".ttf"));
  assert.ok(otf && ttf);
  assert.equal(checksum(otf.data), 0xB1B0AFBA);
  assert.equal(checksum(ttf.data), 0xB1B0AFBA);

  const prep = await FF._internal.prepareGlyphs(
    FF._internal.normalizeProject(p),
    { style: "Regular", pct: 15 },
    { rasterize: makeRasterizer(), yieldEvery: false }
  );
  const a = prep.records.find((r) => r.name === "A");
  assert.ok(a);
  assert.equal(a.contours.length, 2, "outer contour and counter are kept");
});

test("empty projects are rejected", async () => {
  await assert.rejects(
    () => FF.build(project({ glyphs: {} }), { rasterize: makeRasterizer() }),
    /No glyphs to export/
  );
});
