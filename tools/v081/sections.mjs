// Bind-space horizontal sections in mm. The Y levels are measured in the
// full character's frame, NOT the face's local coordinate system. See
// 02 / 10 (depth), 15 (naked frontal contour), 07 / 11 (outer hair).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bakedFraction, depthScale } from "../../studies/serena081/depth.js";
const headOrigin = 1699.89679; // v071 skeleton + rigid face node, millimetres
const input =
  process.env.SERENA_SECTIONS ||
  new URL("../../assets/characters/v081/sections.json", import.meta.url);
const { rows, scalpBlend } = JSON.parse(readFileSync(input, "utf8"));

function smooth(y, a, b) {
  const t = Math.min(1, Math.max(0, (y - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// Slope-limited cubic Hermite interpolation. Squared diameters give a
// rounded pole instead of a conical tip at the last few rows.
for (const [i, row] of rows.entries()) {
  assert(row.length === 8 && row.every(Number.isFinite), "Invalid section");
  assert(!i || row[0] > rows[i - 1][0], "Non-increasing section height");
  assert(row[1] >= 0 && row[2] >= 0 && row.slice(4).every((q) => q > 0));
}
const table = rows.map(([y, w, d, ...other]) => [y, w * w, d * d, ...other]);
const slopes = table.map((row, i) => {
  const prev = table[i - 1],
    next = table[i + 1];
  return row.map((q, j) => {
    const a = prev && (q - prev[j]) / (row[0] - prev[0]);
    const b = next && (next[j] - q) / (next[0] - row[0]);
    if (!prev) return b;
    if (!next) return a;
    return a * b > 0 ? (2 * a * b) / (a + b) : 0;
  });
});
export function sampleSection(y) {
  const i = table.findIndex(([h]) => h >= y);
  if (i < 0) return rows.at(-1);
  if (i === 0) return rows[0];
  const a = table[i - 1],
    b = table[i],
    h = b[0] - a[0],
    t = (y - a[0]) / h;
  return a.map((u, j) => {
    const v =
      u +
      (b[j] - u) * t * t * (3 - 2 * t) +
      h * t * (1 - t) * ((1 - t) * slopes[i - 1][j] - t * slopes[i][j]);
    return j === 1 || j === 2 ? Math.sqrt(Math.max(v, 0)) : v;
  });
}

// Intersect the original radial direction with the superellipse of the
// chosen quadrant. Keep the old UV, connectivity and expression endpoints.
function skull(g) {
  const head = g.json.meshes.find((m) => m.name === "Serena • Head");
  const p = head.primitives.find(
    (p) => g.json.materials[p.material].name === "Porcelain",
  );
  const xyz = g.data(p.attributes.POSITION);
  const active = new Float32Array(xyz.length / 3);
  const shapes = p.targets.map((t) => g.data(t.POSITION));
  for (let k = 0; k < xyz.length; k += 3) {
    const y = headOrigin + xyz[k + 1] * 1000;
    const mix = smooth(y, ...scalpBlend);
    if (!mix) continue;
    assert(
      shapes.every((v) => !v[k] && !v[k + 1] && !v[k + 2]),
      "Scalp overlaps a facial morph",
    );
    const [, w, d, c, front, rear, left, right] = sampleSection(y);
    const x = xyz[k] * 1000,
      z = xyz[k + 2] * 1000 - c;
    if (Math.hypot(x, z) < 0.02) continue; // shared vertex at the apex
    assert(w > 0 && d > 0, "The uppermost section must enclose the head");
    const a = 2 / (x > 0 ? left : right),
      b = 2 / (z > 0 ? front : rear);
    const u = ((2 * Math.abs(x)) / w) ** a,
      v = ((2 * Math.abs(z)) / d) ** b;
    let scale = 1 / Math.sqrt(u + v);
    for (let j = 0; j < 5; j++) {
      const rx = u * scale ** a,
        rz = v * scale ** b;
      scale *= 1 - (rx + rz - 1) / (a * rx + b * rz);
    }
    assert(Number.isFinite(scale) && scale > 0);
    xyz[k] += 0.001 * mix * (scale - 1) * x;
    xyz[k + 2] += 0.001 * mix * (scale - 1) * z;
    active[k / 3] = smooth(y, scalpBlend[0], scalpBlend[0] + 12);
  }
  const original = g.data(p.attributes.NORMAL);
  g.normals(p);
  const normals = g.data(p.attributes.NORMAL);
  for (let k = 0; k < normals.length; k += 3) {
    const mix = active[k / 3];
    if (mix === 1) continue;
    if (!mix) {
      normals.set(original.subarray(k, k + 3), k);
      continue;
    }
    for (let j = k; j < k + 3; j++)
      normals[j] = mix * normals[j] + (1 - mix) * original[j];
    const len = Math.hypot(normals[k], normals[k + 1], normals[k + 2]);
    for (let j = k; j < k + 3; j++) normals[j] /= len;
  }
}

// Posterior thickness = sagittal gap to the back of the skull at the same
// height. Equivalent offsets for the braid and mantle keep the weave fitted.
// Ease the field off over the cowlick, nape and loose locks. Neither the
// facial surface nor the front or sides of the hair are scaled.
export function thickness(y, z) {
  if (y < 1570 || y > 1825 || z > -38) return 0;
  const t = smooth(y, 1570, 1644) * (1 - smooth(y, 1786, 1825));
  const [, , d, c] = sampleSection(Math.max(1640, Math.min(1805, y)));
  const gap = c - d / 2 - z;
  return 0.001 * Math.max(0, gap) * smooth(gap, 0, 8) * t;
}

export function sections(g, fraction = bakedFraction) {
  assert.equal(
    fraction,
    bakedFraction,
    "Update the preview constant for a new baked depth",
  );
  skull(g);
  const layers = new Map();
  for (const m of g.json.meshes.filter((m) => m.name.startsWith("Hair_"))) {
    for (const p of m.primitives) {
      const xyz = g.data(p.attributes.POSITION);
      const field = new Uint8Array(xyz.length / 3);
      for (let k = 0; k < xyz.length; k += 3) {
        const gap = thickness(1000 * xyz[k + 1], 1000 * xyz[k + 2]);
        const packed = Math.round((gap * 255) / depthScale);
        assert(packed <= 255, "Thickness exceeds packed range: " + gap);
        field[k / 3] = packed;
        // Keep the high-resolution default mesh smooth down to sub-mm wisps.
        xyz[k + 2] += fraction * gap;
      }
      if (field.some(Boolean)) g.normals(p);
      layers.set(p, field);
    }
  }
  // Execute AFTER silk(), so its visibility bake sees the final silhouette.
  return function packDepth() {
    for (const [p, field] of layers) {
      const v = g.data(p.attributes._SILK);
      assert(v instanceof Uint8Array && v.length === 4 * field.length);
      for (let i = 0; i < field.length; i++) v[4 * i + 3] = field[i];
    }
  };
}
