import { ink, pens } from "./ink.js";
import * as T from "three";
import { projection } from "./projection.js";

const smooth = T.MathUtils.smoothstep;
const gauss = (x, m, r) => Math.exp(-(((x - m) / r) ** 2));
const lerp = T.MathUtils.lerp;

// The three oriented open loops are the inside margins of the lips and eyes.
// B and C use the same skull as A, but continue those margins into the skin
// instead of leaving the 3D eyeball and oral cavity visible under the artwork.
function continuousSkin(src) {
  const edges = new Map(),
    stride = src.attributes.position.count;
  const ids = Array.from(src.index.array);
  for (let i = 0; i < ids.length; i += 3)
    for (let j = 0; j < 3; j++) {
      const a = ids[i + j],
        b = ids[i + ((j + 1) % 3)];
      if (!edges.delete(b * stride + a)) edges.set(a * stride + b, [a, b]);
    }
  const links = new Map(edges.values()),
    loops = [];
  while (links.size) {
    let i = links.keys().next().value;
    const ring = [];
    while (links.has(i)) {
      ring.push(i);
      const j = links.get(i);
      links.delete(i);
      i = j;
    }
    if (i !== ring[0]) throw Error("Head edge is not a loop");
    loops.push(ring);
  }
  if (loops.length !== 3)
    throw Error("Expected two eyelids and one lip boundary");
  const xyz = Array.from(src.attributes.position.array, (v) => v * 1000);
  const uv = Array.from(src.attributes.uv.array);
  function vertex(x, y, z) {
    uv.push(0.5 + x / 192, 0.5 - y / 246);
    return xyz.push(x, y, z) / 3 - 1;
  }
  for (const ring of loops) {
    const mean = (j) =>
      ring.reduce((sum, i) => sum + xyz[3 * i + j], 0) / ring.length;
    const x = mean(0),
      y = mean(1),
      z = mean(2);
    const n = y < -60 ? 2 : 10;
    let row = ring;
    for (let k = 1; k < n; k++) {
      const next = ring.map((i) =>
        vertex(
          lerp(xyz[3 * i], x, k / n),
          lerp(xyz[3 * i + 1], y, k / n),
          lerp(xyz[3 * i + 2], z, k / n),
        ),
      );
      row.forEach((a, i) => {
        const j = (i + 1) % row.length;
        ids.push(row[j], a, next[i], next[i], next[j], row[j]);
      });
      row = next;
    }
    const center = vertex(x, y, z);
    row.forEach((a, i) => ids.push(row[(i + 1) % row.length], a, center));
  }
  // Orbital bowl, lower lip and philtrum. Preserve the actual bridge, the
  // temples, pinnae, back of skull and the transition into the throat.
  for (let k = 0; k < xyz.length; k += 3) {
    const x = Math.abs(xyz[k]),
      y = xyz[k + 1],
      z = xyz[k + 2];
    const orbit =
      smooth(z, 24, 46) *
      smooth(x, 2, 17) *
      (1 - smooth(x, 60, 73)) *
      smooth(y, -49, -30) *
      (1 - smooth(y, -7, 14));
    const lip =
      smooth(z, 49, 73) *
      (1 - smooth(x, 16, 28)) *
      smooth(y, -94, -85) *
      (1 - smooth(y, -76, -67));
    const plane =
      89.3 -
      0.0059 * x * x -
      0.000033 * x * x * x -
      0.005 * (y + 19) ** 2 +
      2.05 * gauss(x, 37, 18);
    xyz[k + 2] = lerp(
      lerp(z, plane, orbit),
      85.65 - 0.022 * x * x - 0.024 * (y + 80) ** 2,
      lip,
    );
  }
  const geo = new T.BufferGeometry();
  geo.setIndex(ids);
  geo.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      xyz.map((v) => v / 1000),
      3,
    ),
  );
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

// Precompute a directional shape basis. No skin indices, bind matrices or
// expression values are ever changed when changing viewpoint.
function cheeks(geo) {
  const pos = geo.attributes.position,
    rest = pos.array.slice(),
    basis = [];
  for (let i = 0; i < rest.length; i += 3) {
    const x = rest[i] * 1e3,
      y = rest[i + 1] * 1e3,
      z = rest[i + 2] * 1e3,
      a = Math.abs(x);
    if (z <= 14 || y > 17) continue;
    const edge =
      smooth(z, 14, 43) * (1 - smooth(y, -6, 17)) * (1 - smooth(a, 62, 82));
    const jaw = edge * gauss(y, -87, 30),
      orbit = edge * gauss(y, -24, 23);
    basis.push([
      i,
      Math.sign(x),
      orbit * gauss(a, 47, 24),
      edge * gauss(y, -50, 24) * gauss(a, 51, 21),
      jaw * gauss(a, 30, 23),
      edge * gauss(y, -49, 17) * gauss(x, 0, 10),
      edge * gauss(y, -107, 18) * gauss(x, 0, 22),
    ]);
  }
  let last;
  return (yaw, pitch, gain) => {
    const theta = Math.abs(yaw),
      sign = Math.sign(yaw);
    const threeQ =
      smooth(theta, 0, 0.67) * (1 - smooth(theta, 0.71, 1.53)) * gain;
    const profile =
      smooth(theta, 0.45, 1.09) * (1 - smooth(theta, 1.19, 1.64)) * gain;
    const lift = Math.sin(pitch) * gain;
    if (!last && !threeQ && !profile && !lift) return;
    last = !!(threeQ || profile || lift);
    const out = pos.array;
    for (const [k, h, o, c, j, n, t] of basis) {
      const far = h === -sign ? 1 : 0;
      const x =
        threeQ *
          (far
            ? -4.8 * o - 1.68 * c - 1.82 * j
            : 0.9 * o + 1.4 * c + 0.96 * j) +
        1.23 * profile * j;
      const z =
        threeQ *
          (far * (4.25 * o - 2.45 * c) - 2.02 * j + 2.25 * n - 2.26 * t) +
        profile * (3.7 * n - 4.5 * t - 1.6 * j - 1.32 * c + 4.8 * far * o) +
        lift * (1.3 * j + 3 * t);
      out[k] = rest[k] + 0.001 * (h * x + sign * threeQ * (5.1 * t + 4.12 * j));
      out[k + 1] =
        rest[k + 1] +
        0.001 * (lift * (2.3 * n - 2.7 * t) - threeQ * (0.71 * j + 0.79 * c));
      out[k + 2] = rest[k + 2] + 0.001 * z;
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  };
}

export async function surface(model, head) {
  const cut = head.geometry,
    uncut = continuousSkin(cut),
    shape = cheeks(uncut);
  const edge = head.getObjectByName("v073-Jaw");
  const brush = ink(model, head);

  const paint = await projection(head.material, pens.lashes);
  const features = model.parts.filter(
    (p) =>
      !p.isSkinnedMesh &&
      p !== head &&
      !["Porcelain", "Anthelix"].includes(p.userData.color.name),
  );
  return (s) => {
    const enabled = s.version !== "A";
    const geo = enabled ? uncut : cut;
    for (const p of features) p.visible = !enabled;
    head.geometry = geo;
    edge.geometry = geo;
    if (enabled) shape(s.yaw, s.pitch, s.version === "C" ? s.correction : 0);
    brush(s);
    paint({ ...s, enabled });
  };
}
