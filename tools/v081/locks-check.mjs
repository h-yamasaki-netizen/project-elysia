// Geometric QA in bind pose, without hull widths or the ornaments.
// Pixel units, same orthographic scale as the 770 x 770 comparison plates.
// Project all hair triangles onto a 2x mask. A row-by-row comparison
// cannot distinguish the loss of a single tip from a 400px displacement
// when a scan line crosses separate overlapping curls. Compare mask IoU
// and nearest occupied pixels instead. Crown values come from exact edge
// intersections, not the raster or nearest vertices.
import { GLB } from "../v073/glb.mjs";
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const directory = "assets/characters/v081/";
const { curves } = JSON.parse(readFileSync(directory + "locks.json"));
const expectedGroups = new Set(curves.map((c) => c.part));
const rd = (v) => +v.toFixed(2);
function hair(glb) {
  const groups = [];
  const parts = new Set();
  const g = new GLB(directory + glb + ".glb");
  for (const m of g.json.meshes.filter((m) => m.name.startsWith("Hair_"))) {
    const p = m.primitives[0],
      pos = g.data(p.attributes.POSITION),
      idx = g.data(p.indices),
      silk = g.data(p.attributes._SILK);
    const normal = g.data(p.attributes.NORMAL);
    for (let i = 0; i < normal.length; i += 3) {
      const len = Math.hypot(normal[i], normal[i + 1], normal[i + 2]);
      assert(
        Math.abs(1 - len) < 0.001,
        glb + " normal " + m.name + " " + i / 3,
      );
    }
    for (let i = 2; i < silk.length; i += 4) parts.add(silk[i] & 15);
    for (let i = 0; i < idx.length; i += 3) {
      const pack = (j) => silk[idx[i + j] * 4 + 2];
      assert(
        pack(0) === pack(1) && pack(1) === pack(2),
        "Mixed lock attributes",
      );
    }
    groups.push([pos, idx]);
  }
  assert.deepEqual(parts, expectedGroups);
  return groups;
}
const M = 1540;
function scan(groups, angle) {
  const top = angle === "top",
    a = top ? 0 : (angle * Math.PI) / 180,
    u = Math.cos(a) / 0.000565,
    v = Math.sin(a) / 0.000565;
  const pixels = new Uint8Array(M * M),
    upper = new Float64Array(770).fill(Infinity);
  function tri(x0, y0, x1, y1, x2, y2) {
    if (y0 > y1) {
      [x0, x1] = [x1, x0];
      [y0, y1] = [y1, y0];
    }
    if (y1 > y2) {
      [x1, x2] = [x2, x1];
      [y1, y2] = [y2, y1];
    }
    if (y0 > y1) {
      [x0, x1] = [x1, x0];
      [y0, y1] = [y1, y0];
    }
    if (y0 === y2) return;
    const k = (x2 - x0) / (y2 - y0),
      ka = (x1 - x0) / (y1 - y0),
      kb = (x2 - x1) / (y2 - y1);
    for (let j = Math.max(0, Math.ceil(2 * y0)); j < Math.min(M, 2 * y2); j++) {
      const a = x0 * 2 + (j - 2 * y0) * k,
        b =
          j < 2 * y1 ? x0 * 2 + (j - 2 * y0) * ka : x2 * 2 + (j - 2 * y2) * kb;
      const l = Math.max(0, Math.ceil(Math.min(a, b))),
        r = Math.min(M, Math.ceil(Math.max(a, b)));
      if (r > l) pixels.fill(1, j * M + l, j * M + r);
    }
  }
  function edge(x1, y1, x2, y2) {
    if (x1 !== x2) {
      const k = (y2 - y1) / (x2 - x1);
      for (
        let col = Math.max(0, Math.ceil(Math.min(x1, x2)));
        col <= Math.min(769, Math.max(x1, x2));
        col++
      ) {
        upper[col] = Math.min(upper[col], y1 + (col - x1) * k);
      }
    }
  }
  for (const [p, i] of groups) {
    const x = new Float64Array(p.length / 3),
      y = new Float64Array(p.length / 3);
    for (let k = 0; k < x.length; k++) {
      x[k] = 385 + u * p[k * 3] - v * p[k * 3 + 2];
      y[k] = 385 + (top ? p[k * 3 + 2] : 1.6592168 - p[k * 3 + 1]) / 0.000565;
    }
    for (let k = 0; k < i.length; k += 3) {
      const u = i[k],
        v = i[k + 1],
        w = i[k + 2];
      tri(x[u], y[u], x[v], y[v], x[w], y[w]);
      if (angle === 0)
        for (let q = 0; q < 3; q++) {
          const a = i[k + q],
            b = i[k + ((q + 1) % 3)];
          edge(x[a], y[a], x[b], y[b]);
        }
    }
  }
  return { pixels, upper };
}
const high = hair("Serena081-Master"),
  low = hair("Serena081-Game");
const report = {
  vertices: {
    Master: high.reduce((n, [p]) => n + p.length / 3, 0),
    Game: low.reduce((n, [p]) => n + p.length / 3, 0),
  },
  guides: curves.length,
  locks: curves.filter((c) => c.rail !== "b").length,
  partIds: [...expectedGroups].sort((a, b) => a - b),
  lod: {},
};
// Exact nearest covered pixel within a 6-pixel disc. Count larger
// gaps separately rather than silently dropping the outliers.
const disc = [];
for (let j = -12; j <= 12; j++)
  for (let i = -12; i <= 12; i++) {
    const d = Math.hypot(i, j) * 0.5;
    if (d <= 6) disc.push({ i, j, d });
  }
disc.sort((a, b) => a.d - b.d);
function missingDistance(p, pixels) {
  const x = p % M,
    y = Math.floor(p / M);
  for (const { i, j, d } of disc) {
    if (
      x + i >= 0 &&
      x + i < M &&
      y + j >= 0 &&
      y + j < M &&
      pixels[p + j * M + i]
    )
      return d;
  }
  return Infinity;
}
for (const angle of [
  0,
  30,
  45,
  70,
  90,
  135,
  180,
  -30,
  -45,
  -70,
  -90,
  -135,
  "top",
]) {
  const a = scan(high, angle),
    b = scan(low, angle),
    differences = [];
  let common = 0;
  for (let i = 0; i < a.pixels.length; i++) {
    if (a.pixels[i] && b.pixels[i]) common++;
    else if (a.pixels[i] !== b.pixels[i])
      differences.push(missingDistance(i, a.pixels[i] ? b.pixels : a.pixels));
  }
  differences.sort((x, y) => x - y);
  const at = (p) => rd(differences[Math.floor(p * differences.length)]);
  report.lod[angle] = {
    iouPercent: rd((100 * common) / (common + differences.length)),
    unmatchedSamples2x: differences.length,
    over6px: differences.filter((x) => !Number.isFinite(x)).length,
    p95UnmatchedPx: at(0.95),
    p99UnmatchedPx: at(0.99),
  };
  if (angle === 0)
    report.crown = {
      from: 245,
      to: 525,
      step: 10,
      master: Array.from({ length: 29 }, (_, k) => rd(a.upper[245 + 10 * k])),
      game: Array.from({ length: 29 }, (_, k) => rd(b.upper[245 + 10 * k])),
    };
}
console.log(report);
writeFileSync("docs/v081/locks.json", JSON.stringify(report, null, 2) + "\n");
