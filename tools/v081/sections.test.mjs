// Run from the repository root after building both variants. These checks
// use the delivered GLBs and the very same A/B/C switch as the web viewer.
import assert from "node:assert/strict";
import { BufferAttribute, BufferGeometry, Vector3 } from "three";
import { GLB } from "../v073/glb.mjs";
import { depthScale, setDepth } from "../../studies/serena081/depth.js";
import { thickness } from "./sections.mjs";

const reference = new GLB("assets/characters/v080/svg/Serena080-SVG.glb");
const origin = 1699.89679; // mm, rigid skin node in the bind frame
function surface(g) {
  return g.json.meshes
    .find((m) => m.name === "Serena • Head")
    .primitives.find((p) => g.json.materials[p.material].name === "Porcelain");
}
function verifyHead(g) {
  const before = surface(reference),
    after = surface(g);
  const a = reference.data(before.attributes.POSITION),
    b = g.data(after.attributes.POSITION);
  const ids = g.data(after.indices);
  assert.deepEqual(ids, reference.data(before.indices));
  assert.deepEqual(
    g.data(after.attributes.TEXCOORD_0),
    reference.data(before.attributes.TEXCOORD_0),
  );
  for (const [i, t] of after.targets.entries())
    for (const k of Object.keys(t))
      assert.deepEqual(g.data(t[k]), reference.data(before.targets[i][k]));
  let count = 0,
    shift = 0;
  for (let k = 0; k < a.length; k += 3) {
    assert.equal(a[k + 1], b[k + 1]);
    const mm = 1000 * Math.hypot(a[k] - b[k], a[k + 2] - b[k + 2]);
    if (a[k + 1] * 1000 + origin < 1708)
      assert.equal(mm, 0, "Facial vertex moved");
    if (mm) {
      count++;
      shift += mm;
    }
  }
  assert(count > 0, "Unchanged scalp");
  const normal = (xyz, i) => {
    const p = (j) => new Vector3().fromArray(xyz, ids[i + j] * 3);
    const v = p(0);
    return p(1).sub(v).cross(p(2).sub(v));
  };
  for (let i = 0; i < ids.length; i += 3)
    assert(
      normal(a, i).dot(normal(b, i)) > 0,
      "Flipped head triangle at " + i / 3,
    );
  return { count, meanMM: +(shift / count).toFixed(4) };
}
function loadGeometry(g, p) {
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(g.data(p.attributes.POSITION).slice(), 3),
  );
  geometry.setIndex(new BufferAttribute(g.data(p.indices), 1));
  if (p.attributes._SILK != null) {
    assert(g.json.accessors[p.attributes._SILK].normalized);
    geometry.setAttribute(
      "_silk",
      new BufferAttribute(g.data(p.attributes._SILK), 4, true),
    );
  }
  return geometry;
}

// Intersect a horizontal plane with triangles. Project each resulting segment
// onto 180 radial half-lines. Report the outermost surface and rear extent.
const directions = Array.from({ length: 180 }, (_, j) => [
  Math.sin((j * Math.PI) / 90),
  Math.cos((j * Math.PI) / 90),
]);
function section(parts, y) {
  const radius = new Float64Array(directions.length);
  let rear = 0;
  for (const { geometry } of parts) {
    const v = geometry.attributes.position.array,
      ids = geometry.index.array;
    for (let i = 0; i < ids.length; i += 3) {
      const h = (j) => v[3 * ids[i + j] + 1] > y;
      if (h(0) === h(1) && h(1) === h(2)) continue;
      const segment = [];
      for (let j = 0; j < 3; j++) {
        const n = (j + 1) % 3;
        if (h(j) === h(n)) continue;
        const a = 3 * ids[i + j],
          b = 3 * ids[i + n],
          t = (y - v[a + 1]) / (v[b + 1] - v[a + 1]);
        const x = v[a] + t * (v[b] - v[a]),
          z = v[a + 2] + t * (v[b + 2] - v[a + 2]);
        segment.push(x, z);
        rear = Math.max(rear, -z);
      }
      const [x, z, X, Z] = segment;
      for (let j = 0; j < directions.length; j++) {
        const [dx, dz] = directions[j],
          left = x * dz - z * dx,
          right = X * dz - Z * dx;
        if (left * right > 0 || left === right) continue;
        const t = left / (left - right);
        radius[j] = Math.max(
          radius[j],
          (x + t * (X - x)) * dx + (z + t * (Z - z)) * dz,
        );
      }
    }
  }
  return { radius, rear: rear * 1000 };
}
function hair(g) {
  return g.json.meshes
    .filter((m) => m.name.startsWith("Hair_"))
    .flatMap((m) =>
      m.primitives.map((p) => ({
        geometry: loadGeometry(g, p),
        userData: { key: m.name },
        original: g.data(p.attributes.POSITION),
        normals: g.data(p.attributes.NORMAL),
      })),
    );
}
const heights = [1680, 1740];
const oldHair = hair(reference);
const oldSkin = [{ geometry: loadGeometry(reference, surface(reference)) }];
console.log(
  "Reference depths (bind mm)",
  heights.map((y) => ({
    y,
    base: +section(oldSkin, (y - origin) / 1000).rear.toFixed(2),
    mantle: +section(
      oldHair.filter((p) => p.userData.key === "Hair_Mantle"),
      y / 1000,
    ).rear.toFixed(2),
    hair: +section(oldHair, y / 1000).rear.toFixed(2),
  })),
);
function test(lod) {
  const g = new GLB("assets/characters/v081/Serena081-" + lod + ".glb");
  const skull = verifyHead(g),
    parts = hair(g);
  const model = { parts },
    skin = [{ geometry: loadGeometry(g, surface(g)) }];
  const levels = [
    1706, 1710, 1714, 1718, 1722, 1726, 1730, 1733, 1738, 1743, 1748, 1758,
    1768, 1778, 1788, 1798, 1808, 1814,
  ];
  let coverageRays = 0;
  const bases = levels.map((y) => section(skin, (y - origin) / 1000).radius);
  const axial = [];
  for (const depth of [0, 0.1, 0.2]) {
    setDepth(model, depth);
    for (const { geometry, original, normals } of parts) {
      const v = geometry.attributes.position.array;
      if (depth === 0.2) {
        assert.deepEqual(v, original, "Returning to C should be exact");
        if (geometry.attributes.normal)
          assert.deepEqual(
            geometry.attributes.normal.array,
            normals,
            "Returning to C must also restore its normals",
          );
      }
      for (let k = 0; k < v.length; k += 3) {
        assert.equal(v[k], original[k]);
        assert.equal(v[k + 1], original[k + 1]);
        const delta = original[k + 2] - v[k + 2];
        const gap = thickness(
          1000 * v[k + 1],
          1000 *
            (v[k + 2] -
              depth * geometry.attributes._silk.getW(k / 3) * depthScale),
        );
        assert(
          Math.abs(delta - (0.2 - depth) * gap) < 0.00006,
          "Depth error > 0.06mm",
        );
      }
    }
    const extents = heights.map((y) => section(parts, y / 1000).rear);
    for (const [i, y] of levels.entries()) {
      const { radius } = section(parts, y / 1000);
      for (let j = 0; j < radius.length; j++) {
        // Keep the deliberate part in the bangs. Check both temples without
        // ornaments so a hairpin cannot accidentally conceal a gap.
        if (y < 1748 && Math.min(j, radius.length - j) * 2 < 40) continue;
        coverageRays++;
        assert(
          radius[j] > bases[i][j] && bases[i][j] > 0,
          lod +
            " exposed scalp at y=" +
            y +
            ", angle=" +
            2 * j +
            ", depth=" +
            depth,
        );
      }
    }
    if (axial.length) assert(extents.every((v, i) => v < axial.at(-1)[i]));
    axial.push(extents.map((v) => +v.toFixed(2)));
  }
  console.log(lod, {
    skull,
    rearMMat1680and1740: axial,
    coverageRays,
  });
}
for (const lod of process.argv.length > 2
  ? process.argv.slice(2)
  : ["Master", "Game"])
  test(lod);
