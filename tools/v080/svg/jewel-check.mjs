// Bind-pose inspection. Each sampled cut point on a front-facing cast must
// stand proud of the fringe beneath it. Ignore the hidden back and anchors.
import { GLB } from "../../v073/glb.mjs";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
const dir = new URL("../../../assets/characters/v080/svg/", import.meta.url);
const model = new GLB(
  process.argv[2] || fileURLToPath(new URL("Serena080-SVG.glb", dir)),
);
const { groups } = JSON.parse(
  readFileSync(new URL("jewel-guides.json", dir), "utf8"),
);
const source = model.json.meshes.find((m) => m.name === "Aster_Wings")
  .primitives[0];
const points = model.data(source.attributes.POSITION),
  tri = model.data(source.indices);
assert.equal(
  groups.reduce((n, g) => n + g.count, 0),
  points.length / 3,
);
const grid = new Map(),
  cell = (x) => Math.floor(x * 250); // 4 mm per cell
for (const mesh of model.json.meshes.filter((m) =>
  m.name.startsWith("Hair_"),
)) {
  for (const p of mesh.primitives) {
    const P = model.data(p.attributes.POSITION),
      indices = model.data(p.indices);
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i] * 3,
        b = indices[i + 1] * 3,
        c = indices[i + 2] * 3;
      const ax = P[a],
        ay = P[a + 1],
        bx = P[b],
        by = P[b + 1],
        cx = P[c],
        cy = P[c + 1];
      const x0 = cell(Math.min(ax, bx, cx)),
        x1 = cell(Math.max(ax, bx, cx));
      const y0 = cell(Math.min(ay, by, cy)),
        y1 = cell(Math.max(ay, by, cy));
      if (y1 < cell(1.68) || y0 > cell(1.82)) continue;
      const det = (ax - cx) * (by - cy) - (bx - cx) * (ay - cy);
      if (Math.abs(det) < 1e-13) continue;
      const depth = (x, y) => {
        const u = ((x - cx) * (by - cy) - (y - cy) * (bx - cx)) / det;
        const v = ((ax - cx) * (y - cy) - (ay - cy) * (x - cx)) / det;
        if (u >= 0 && v >= 0 && u + v <= 1)
          return u * P[a + 2] + v * P[b + 2] + (1 - u - v) * P[c + 2];
        return -Infinity;
      };
      for (let x = x0; x <= x1; x++)
        for (let y = y0; y <= y1; y++) {
          const key = x + 1024 * y;
          if (!grid.has(key)) grid.set(key, []);
          grid.get(key).push(depth);
        }
    }
  }
}
const results = [];
for (const { name, start, count } of groups.filter((g) =>
  /^(Gilt bezel|Aquamarine) · [LR]$/.test(g.name),
)) {
  let clearance = Infinity,
    tested = 0,
    overHair = 0,
    clipped = 0;
  const inspect = (x, y, z) => {
    const rays = grid.get(cell(x) + 1024 * cell(y)) || [];
    let nearest = -Infinity;
    for (const depth of rays) nearest = Math.max(nearest, depth(x, y));
    tested++;
    if (nearest === -Infinity) return;
    overHair++;
    const gap = 1000 * (z - nearest);
    if (gap < 0) clipped++;
    clearance = Math.min(gap, clearance);
  };
  for (let i = 3 * start; i < 3 * (start + count); i += 3)
    inspect(points[i], points[i + 1], points[i + 2]);
  for (let i = 0; i < tri.length; i += 3) {
    if (tri[i] < start || tri[i] >= start + count) continue;
    const a = tri[i] * 3,
      b = tri[i + 1] * 3,
      c = tri[i + 2] * 3;
    inspect(
      ...[0, 1, 2].map(
        (j) => (points[a + j] + points[b + j] + points[c + j]) / 3,
      ),
    );
  }
  results.push({
    name,
    tested,
    overHair,
    clipped,
    minimumZmm: +clearance.toFixed(3),
  });
}
console.log(JSON.stringify(results, null, 2));
assert.equal(results.length, 4);
assert.ok(
  results.every((test) => test.overHair && test.clipped === 0),
  "Tines cut through hair, check head seat",
);
