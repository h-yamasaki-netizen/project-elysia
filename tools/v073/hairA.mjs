// Recut the individual locks of the v0.7.1 exports, preserving connectivity,
// texture coordinates and weights. The exported bind-space unit is one metre.
// All control points and offsets used by this file are in millimetres.
import {
  BufferGeometry,
  BufferAttribute,
  CatmullRomCurve3,
  Vector3,
} from "three";
import assert from "node:assert/strict";

function blend(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
const pulse = (x, mid, radius) => Math.exp(-(((x - mid) / radius) ** 2));
const mix = (x, y, t) => x + (y - x) * t;

// Recover the connected locks from both GLBs. Blender's Game export combines
// all five hair meshes AND the ornament in the same mesh. Never alter the
// ornament islands, even their normals.
function locks(P, I, U) {
  const parents = Uint32Array.from({ length: P.length / 3 }, (_, i) => i);
  const root = (i) => {
    while (i !== parents[i]) {
      parents[i] = parents[parents[i]];
      i = parents[i];
    }
    return i;
  };
  for (let i = 0; i < I.length; i += 3) {
    const first = root(I[i]);
    parents[root(I[i + 1])] = first;
    parents[root(I[i + 2])] = first;
  }
  const groups = new Map();
  for (let i = 0; i < parents.length; i++) {
    const tile =
      Math.floor(U[2 * i] * 8) + 8 * Math.floor((1 - U[2 * i + 1]) * 4);
    if (tile >= 4) continue;
    const group = root(i);
    if (!groups.has(group)) groups.set(group, new Map());
    const rows = groups.get(group);
    const v = Math.round(((4 * (1 - U[2 * i + 1]) - 0.021) / 0.958) * 10000);
    if (!rows.has(v)) rows.set(v, []);
    rows.get(v).push(i);
  }
  return [...groups.values()];
}
// The two separate tendrils in front of the ear follow a smooth C-arc
// with the ends turning behind the earring. Their original skin is retained.
const outerWisp = new CatmullRomCurve3(
  [
    [90, 1759, 50.5],
    [98, 1735, 54],
    [108, 1708, 55],
    [123, 1684, 52],
    [144, 1662, 46],
    [155, 1642, 37],
    [155, 1622, 24],
    [145, 1609, 11],
    [127, 1603, 0],
  ].map((v) => new Vector3(...v)),
);
function reshape(id, t, x, y, z, cx, cy, cz) {
  const s = Math.sign(cx) || 1;
  const dx = x - cx,
    dy = y - cy,
    dz = z - cz;
  // The four central locks are progressively tapered and banked so the
  // narrowest point passes between the eyes. Avoid spreading across one eye
  // as the view crosses the nose. Keep some hair clear of the bridge.
  if (id > 0 && id < 21) {
    // Fold the cut ends of the crown into the mantle instead of exposing
    // bright cross sections just below the jaw.
    const w = blend(0.76, 0.99, t) * blend(1652, 1618, cy);
    x = cx + dx * (1 - 0.92 * w);
    y = cy + dy * (1 - 0.92 * w) + 14 * w;
    z = cz + dz * (1 - 0.95 * w) - 14 * w;
  } else if (id >= 21 && id <= 24) {
    const w = blend(1760, 1697, cy);
    const tip = blend(1730, 1672, cy);
    const k = id - 21;
    const ex = [10.8, -4, 4.4, 3.4][k];
    const targetX = mix(
      [-3.2, -17, -17, 6.5][k],
      ex,
      Math.pow(Math.max(0, (1724 - cy) / 53), [2.55, 1.5, 1.6, 1.2][k]),
    );
    const width = mix(1, [0.7, 0.64, 0.66, 0.4][k], w);
    x = mix(cx, targetX, w) + dx * width;
    y = cy + dy * width + tip * [12, 12, 12.4, 14.6][k];
    const crown = blend(1760, 1736, cy);
    const targetZ =
      [108.1, 105.9, 114.7, 106.5][k] -
      [11.7, 6.8, 16, 8.5][k] * blend(1711, 1676, y);
    z =
      mix(cz, targetZ, crown) +
      dz * mix(1, 0.52, w) -
      pulse(y, 1687, 9) * [2.4, 1.8, 2.7, 1.4][k];
  } else if (id >= 25 && id < 41) {
    const j = (id - 25) % 8;
    // Preserve the asymmetric pair of swept blades at the temples. Lift
    // their leading edge and subdivide the formerly blunt silhouette.
    const tip = blend(0.35, 1, t);
    if (j <= 3) {
      const sign = id < 33 ? -1 : 1;
      const amount = blend(0.13, 0.56, t);
      const weight = tip * (0.5 + 0.5 * tip);
      const arc = pulse(t, 0.75, 0.24);
      x =
        cx +
        dx * (1 - 0.12 * amount) +
        sign *
          ([0, 1.5, -0.8, -1.7][j] * amount + [1.4, 3.2, 2.8, 3.8][j] * arc);

      y =
        cy +
        dy * (1 - 0.09 * amount) +
        amount * 0.4 -
        weight * [0.6, 1.3, 5.1, 1][j] +
        arc * [0, -2.8, -3.9, 4.8][j];
      z = cz + dz * (1 - 0.25 * amount) + [0, 3.5, 3.6, 5][j] * amount;
    } else if (j <= 6) {
      // Separate the two wisps below the eyes. Leave the outermost
      // turning wisp tucked under the unchanged feather clasp.
      const w = blend(0.08, 0.7, t);
      x =
        cx +
        dx * (1 - 0.28 * w) -
        s * tip * [8.4, 14, 3.2][j - 4] +
        s * pulse(t, 0.71, 0.17) * [3.8, 2.8, 1.3][j - 4];
      y =
        cy +
        dy * (1 - 0.23 * w) +
        tip * [0.4, 2.3, 7.5][j - 4] -
        pulse(t, 0.78, 0.18) * [3.8, 2.5, 0][j - 4];
      z =
        cz +
        dz * (1 - 0.33 * w) +
        tip * [4.4, 14, 2][j - 4] +
        (j === 4 ? 7 * pulse(y, 1707, 16) : 0);
    } else if (j === 7) {
      // Thin crown wisps rest close to the broad crown blades.
      const w = blend(0.17, 0.7, t);
      y = cy + dy * 0.82 - 8.3 * w;
      x = cx + dx * 0.74 - s * 3.8 * w;
      z = cz + dz * 0.78;
    }
  } else if (id === 41) {
    // Smaller loop at the crown.
    y -= 10.4 * blend(1827, 1856, cy);
    x += 8.5 * blend(0.34, 0.87, t);
    z = cz + 0.78 * dz;
  } else if (id >= 42 && id < 50) {
    const j = (id - 42) % 4;
    if (j <= 1) {
      // Loosen the flat, parallel temple locks at the neck, and fan them
      // apart over the cape. Only the width and depth about the local
      // centre are compressed; the lower curl retains its authored motion.
      const w = blend(0.03, 0.34, t),
        arc = pulse(t, 0.58, 0.22);
      const curve = blend(0.76, 1, t);
      x =
        cx +
        dx * (1 - 0.16 * w) +
        s *
          (j === 0
            ? 6.6 * arc - 11.5 * curve + 5 * pulse(t, 0.82, 0.1)
            : -9.1 * arc - 5.6 * curve);
      y = cy + dy * (1 - 0.2 * w) - curve * (j === 0 ? 4 : 1);
      z = cz + dz * (1 - 0.34 * w) + arc * (j === 0 ? 3.1 : 1.5);
    }
  } else if (id >= 50 && id < 80) {
    // Open the long curls at the bottom, with a flatter section through
    // the mid-lengths. Do not change the nape, bind points or curl count.
    const j = (id - 50) % 15;
    const tEnd = blend(0.73, 1, t),
      mid = blend(0.24, 0.63, t);
    const angle = j * 0.82 + s * 1.6;
    x = cx + dx * (1 - 0.1 * tEnd) + Math.sin(angle) * tEnd * 7.8;
    y = cy + dy * (1 - 0.12 * mid) + Math.cos(angle) * tEnd * 5;
    z = cz + dz * (1 - 0.2 * mid) + Math.cos(angle * 1.2) * tEnd * 4.6;
  } else if (id >= 80) {
    const j = (id - 80) % 14;
    const w = blend(0.12, 0.73, t);
    x = cx + dx * (1 - 0.12 * w) + s * (j === 0 ? -3.1 : 2.5) * w;
    z = cz + dz * (1 - 0.2 * w);
    if (j === 5) {
      const p = outerWisp.getPoint(t);
      x = s * p.x + dx * (1 - 0.4 * w);
      y = p.y + dy * (1 - 0.34 * w);
      z = p.z + dz * (1 - 0.3 * w);
    }
  }
  return [x, y, z];
}

export async function hairA(g, lod) {
  // The source is pinned to the 071 exports. Keep the same lock numbers
  // in Master and Game; the former retains five named meshes.
  const islands = {
    Hair_Crown: [0, 21],
    Hair_Fringe: [21, 21],
    Hair_Temples: [42, 8],
    Hair_Mantle: [50, 30],
    Hair_Wisps: [80, 28],
  };
  let total = 0;
  for (const mesh of g.json.meshes) {
    if (!Object.hasOwn(islands, mesh.name)) continue;
    const p = mesh.primitives[0];
    const { POSITION, NORMAL, TEXCOORD_0 } = p.attributes;
    const P = g.data(POSITION),
      N = g.data(NORMAL),
      U = g.data(TEXCOORD_0),
      I = g.data(p.indices);
    const paths = locks(P, I, U);
    const [offset, count] = islands[mesh.name];
    assert.equal(paths.length, lod === "Game" ? 108 : count);
    total += paths.length;
    const moved = [],
      seams = [];
    for (const [index, path] of paths.entries()) {
      const id = index + offset;
      if (id < 21 && (id === 0 || (id - 1) % 10 < 5)) continue;
      const keys = [...path.keys()].sort((a, b) => a - b);
      const centers = keys.map((k) =>
        [0, 1, 2].map((axis) => {
          const values = path.get(k).map((i) => P[3 * i + axis] * 1000);
          return (Math.max(...values) + Math.min(...values)) * 0.5;
        }),
      );
      // Fair corners in the centreline, leaving the attachment and tips fixed.
      const rate =
        id >= 80
          ? id === 85 || id === 99
            ? 0
            : 0.43
          : id >= 50
            ? 0.29
            : id >= 42
              ? 0.23
              : id >= 25
                ? 0.18
                : id >= 21
                  ? 0.09
                  : 0;
      const shift = centers.map((p, i) =>
        p.map((v, a) =>
          !i || i === keys.length - 1
            ? 0
            : rate * (centers[i - 1][a] + centers[i + 1][a] - 2 * v),
        ),
      );
      for (const [r, v] of keys.entries()) {
        const ids = path.get(v);
        const xyz = (i) => [0, 1, 2].map((j) => P[3 * i + j] * 1000);
        const row = ids.map(xyz);
        const center = centers[r];
        const duplicates = new Map();
        for (const [j, i] of ids.entries()) {
          const pos = reshape(id, v / 1e4, ...row[j], ...center);
          P.set(
            pos.map((q, k) => (q + shift[r][k]) * 0.001),
            3 * i,
          );
          const key = row[j].map((x) => x.toFixed(4)).join("/");
          if (duplicates.has(key)) seams.push([duplicates.get(key), i]);
          else duplicates.set(key, i);
          moved.push(i);
        }
      }
    }
    if (!moved.length) continue;
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(P, 3));
    geo.setIndex(new BufferAttribute(I, 1));
    geo.computeVertexNormals();
    const normals = geo.attributes.normal.array;
    for (const i of moved) {
      if (Math.hypot(...normals.subarray(3 * i, 3 * i + 3)) > 0.9)
        N.set(normals.subarray(3 * i, 3 * i + 3), 3 * i);
    }
    for (const [a, b] of seams) {
      const sum = [0, 1, 2].map((k) => N[3 * a + k] + N[3 * b + k]);
      const mag = Math.hypot(...sum);
      if (mag > 0.1) {
        const q = sum.map((x) => x / mag);
        N.set(q, 3 * a);
        N.set(q, 3 * b);
      }
    }
  }
  assert.equal(total, 108);
}
