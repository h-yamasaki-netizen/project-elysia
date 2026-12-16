// Serena 081. All paths and widths are in editable locks.json.
// The same cage is sampled for both models. "Game" changes subdivision
// density only. No silhouette contours or wisps are omitted.
import { readFileSync } from "node:fs";
import { lockSheet } from "./locks-svg.mjs";
import { Vector3 } from "three";
const { sin, cos, PI, min, max, abs } = Math;
const V = (...a) => new Vector3(...a);
const unit = (x) => max(0, min(1, x));
const fade = (a, b, x) => {
  const t = unit((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const toPoint = ([x, y, z]) => V(x, 1700 - y, z);

// GLB supports a single _SILK attribute even on Blender versions where
// custom normalized byte attributes of the same type alias on import.
// b packs highlight (high nibble) and part ID (low nibble), both constant
// over a lock. The other channels belong to the AO bake and depth field.
const metadata = new WeakMap();
export function finishHair(g) {
  const map = metadata.get(g);
  if (!map) throw Error("Call recutHair before finishHair");
  for (const [p, packed] of map) {
    const silk = g.data(p.attributes._SILK);
    if (silk.length !== packed.length * 4) throw Error("Invalid hair bake");
    for (let i = 0; i < packed.length; i++) silk[4 * i + 2] = packed[i];
  }
  metadata.delete(g);
}
function mesh() {
  return { style: [], pos: [], uv: [], j: [], w: [], idx: [] };
}
function curve(points, t) {
  const k = (points.length - 1) * unit(t);
  const i = min(Math.floor(k), points.length - 2),
    u = k - i;
  return points[i].map((b, j) => {
    const c = points[i + 1][j],
      a = points[max(0, i - 1)][j],
      d = points[min(points.length - 1, i + 2)][j];
    return (
      b +
      0.5 *
        u *
        (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * b - 3 * c + d - a)))
    );
  });
}
export function recutHair(g, lod) {
  const game = lod === "Game";
  const joints = g.json.skins[0].joints.map((i) => g.json.nodes[i].name);
  const bone = (name) => {
    let i = joints.indexOf(name);
    if (i < 0) throw Error(name);
    return i;
  };
  const head = bone("head");
  const groups = Object.fromEntries(
    ["Crown", "Fringe", "Temples", "Mantle", "Wisps"].map((k) => [k, mesh()]),
  );
  const { Crown, Fringe } = groups;
  let code = (8 << 4) | 1;
  function vertex(m, p, tile, u, v, mode, x, y) {
    m.style.push(code);
    m.pos.push(p.x * 0.001, p.y * 0.001, p.z * 0.001);
    m.uv.push(
      (tile + 0.021 + 0.958 * unit(u)) / 8,
      1 - (0.021 + 0.958 * unit(v)) / 4,
    );
    if (mode === "static") {
      m.j.push(head, 0, 0, 0);
      m.w.push(1, 0, 0, 0);
      return;
    }
    const side = x < 0 ? "right" : "left";
    if (mode === "temple") {
      const w = fade(55, 186, y);
      m.j.push(head, bone(side + "Temple"), 0, 0);
      m.w.push(1 - w, w, 0, 0);
    } else {
      const w = fade(20, 195, y),
        w2 = fade(236, 427, y),
        l = fade(-54, 54, x);
      if (w2 === 0) {
        m.j.push(head, bone("leftLocks"), bone("rightLocks"), 0);
        m.w.push(1 - w, w * l, w * (1 - l), 0);
      } else {
        m.j.push(
          bone("leftLocks"),
          bone("rightLocks"),
          bone("leftEnds"),
          bone("rightEnds"),
        );
        m.w.push((1 - w2) * l, (1 - w2) * (1 - l), w2 * l, w2 * (1 - l));
      }
    }
  }
  // Lattice across the part, not a latitude sphere. Centre y,z and temple
  // x,y,z are independent in each row. Longitudinal scallops run towards
  // the ears and the temple braid. Hide the ends beneath the forelocks.
  const under = [
    [1743, 94, 70, 1730, 46],
    [1771, 94, 89, 1708, 39],
    [1801, 72, 93, 1706, 25],
    [1817, 47, 97, 1708, 6],
    [1825, 13, 98, 1701, -15],
    [1823, -23, 98, 1694, -35],
    [1813, -59, 94, 1682, -53],
    [1790, -92, 84, 1671, -72],
    [1759, -115, 73, 1657, -84],
    [1721, -123, 66, 1641, -89],
    [1680, -118, 61, 1628, -84],
    [1651, -108, 53, 1619, -77],
  ];
  const cols = game ? 32 : 68,
    bands = game ? 24 : 48;
  for (let i = 0; i <= bands; i++) {
    const t = i / bands,
      [cy, cz, sx, sy, sz] = curve(under, t);
    for (let j = 0; j <= cols; j++) {
      const h = (2 * j) / cols - 1,
        u = h * PI * 0.5,
        rise = cos(u),
        side = sin(u);
      const arc = sin(PI * t),
        rib = sin(t * PI * 12 + 1.8 * side * side + 0.15 * side);
      const x = side * sx + rise * (-7 + 9 * t);
      const y = sy + (cy - sy) * rise + 1.6 * rib * rise * arc;
      const z = sz + (cz - sz) * rise + 2 * side * side * arc;
      vertex(Crown, V(x, y, z), 3, 0.5 + 0.36 * rib, abs(h), "static");
      if (i && j) {
        const k = i * (cols + 1) + j;
        Crown.idx.push(k - cols - 2, k - cols - 1, k, k, k - 1, k - cols - 2);
      }
    }
  }
  const file =
    process.env.SERENA_LOCKS ||
    new URL("../../assets/characters/v081/locks.json", import.meta.url);
  const { curves, units } = JSON.parse(readFileSync(file, "utf8"));
  if (units !== "m" || !curves.length) throw Error("Invalid hair cage");
  const names = new Set();
  for (const c of curves) {
    if (
      !groups[c.group] ||
      names.has(c.name) ||
      c.points.length < 2 ||
      !c.points.every(
        (p) => p.length === 4 && p.every(Number.isFinite) && p[3] > 0,
      ) ||
      !Number.isInteger(c.part) ||
      c.part < 1 ||
      c.part > 13 ||
      !["tip", "thickness", "profile", "highlight", "curl", "roll"].every((k) =>
        Number.isFinite(c[k]),
      )
    )
      throw Error("Invalid or duplicate guide " + c.name);
    names.add(c.name);
  }
  // Sweep a flattened lens, offsetting a soft ridge from the midplane.
  // Broad bangs and root petals have *two* editable paths, so their
  // transverse section also encodes depth and bends independent of width.
  for (let i = 0; i < curves.length; i++) {
    const c = curves[i],
      m = groups[c.group];
    code = (Math.round(15 * unit(c.highlight)) << 4) | c.part;
    const local = (o) =>
      o.points.map(([x, y, z, r]) => [
        1000 * x,
        1700 - 1000 * y,
        z * 1000,
        1000 * r,
      ]);
    const a = local(c);
    let b;
    if (c.rail) {
      const other = curves[++i];
      if (
        c.rail !== "a" ||
        other?.rail !== "b" ||
        other.points.length !== a.length
      )
        throw Error("Mismatched rails " + c.name);
      b = local(other);
    }
    const center = (t) => {
      const p = toPoint(curve(a, t));
      return b ? p.lerp(toPoint(curve(b, t)), 0.5) : p;
    };
    const fine = c.part === 12 || (Math.max(...a.map((v) => v[3])) < 4 && !b);
    const plait = c.part === 8;
    const templeLOD = game && (c.part === 4 || c.part === 6);
    const div =
      game && !templeLOD
        ? b
          ? 3.8
          : fine || plait
            ? 1.85
            : 2.6
        : b
          ? 8.4
          : fine || plait
            ? 3.7
            : 5.2;
    const rows = Math.ceil(div * (a.length - 1)),
      n =
        game && !templeLOD
          ? b
            ? 12
            : fine
              ? 6
              : 8
          : b
            ? 24
            : fine
              ? 8
              : plait
                ? 10
                : 14;
    const offset = m.pos.length / 3;
    let prev;
    for (let k = 0; k <= rows; k++) {
      const t = k / rows;
      const point = center(t);
      const p = curve(a, t);
      const tang = center(t + 0.001)
        .sub(center(t - 0.001))
        .normalize();
      const guide = V(...c.front);
      if (c.part === 1 || m === Fringe) guide.y += 0.76 * fade(-32, -118, p[1]);
      // Bring paired sculpted roots to the part as broad slices.
      // The local cross sections turn sideways once over the brow.
      if (c.part === 1 && m === Crown)
        guide.lerp(V(0, 1, 0), 1 - fade(0.025, 0.24, t));
      let across = b ? toPoint(curve(b, t)).sub(toPoint(p)) : guide.cross(tang);
      const radius = b ? across.length() * 0.5 : p[3];
      if (across.lengthSq() < 1e-8) across = prev?.clone() ?? V(1, 0, 0);
      across.normalize();
      if (!b && prev) {
        if (across.dot(prev) < 0) across.negate();
        // Transport the previous section around strong bends, then relax
        // towards the artistic guide to avoid a half-turn at the curled tip.
        const transported = prev.clone().addScaledVector(tang, -tang.dot(prev));
        if (transported.lengthSq() > 0.05)
          across.lerp(transported.normalize(), game ? 0.34 : 0.49).normalize();
      }
      prev = across.clone();
      const phase = 0.93 * c.tile + 0.74 * c.part + 2.7 * c.roll;
      across.applyAxisAngle(
        tang,
        c.roll * (0.46 - cos(t * PI)) + (b ? 0 : 0.105 * sin(6 * t + phase)),
      );
      const normal = tang.clone().cross(across).normalize();
      const taper = Math.pow(max(0.07, 1 - fade(0.71, 1, t)), c.tip - 1);
      const r = max(0.085, radius * taper);
      const twist = sin(PI * t + phase);
      const thickness =
        (b ? min(7, r * c.thickness) : r * c.thickness) *
        (0.92 + 0.12 * twist + 0.05 * sin(7 * t - phase));
      point.addScaledVector(normal, c.curl * fade(0.71, 1, t));
      for (let j = 0; j < n; j++) {
        const angle = (2 * PI * j) / n,
          x = -cos(angle),
          y = sin(angle);
        const bulge = Math.sign(y) * Math.pow(abs(y), c.profile);
        const ridge = 1 - 0.25 * x * x + (c.ridge ?? 0.13 * twist) * x;
        const h =
          thickness *
          (bulge * ridge * (y > 0 ? 1 : 0.67) +
            0.07 * sin(PI * x) +
            0.16 * twist * x * x);
        const vertexPoint = point
          .clone()
          .addScaledVector(across, r * x)
          .addScaledVector(normal, h);
        vertex(
          m,
          vertexPoint,
          c.tile,
          0.5 + 0.499 * x,
          t,
          c.mode,
          point.x,
          1700 - point.y,
        );
        if (k) {
          const u = offset + k * n + j,
            v = offset + k * n + ((j + 1) % n);
          m.idx.push(u - n, u, v, v, v - n, u - n);
        }
      }
    }
  }
  if (!process.env.SERENA_LOCKS && !game) lockSheet(curves);
  const map = new Map();
  metadata.set(g, map);
  for (const m of g.json.meshes) {
    if (!m.name.startsWith("Hair_")) continue;
    const p = m.primitives[0],
      meshData = groups[m.name.slice(5)];
    const { pos, uv, j, w, idx } = meshData;
    // Ease the swept hair under the tilted star rather than leaving the
    // stone buried in the front wing or floating in front of the profile.
    if (m.name === "Hair_Fringe")
      for (let i = 0; i < pos.length; i += 3) {
        const x = Math.abs(pos[i]) * 1000,
          y = 1644 - pos[i + 1] * 1000,
          z = pos[i + 2] * 1000;
        const tangent = (x - 94 - 0.075 * y) * 0.6 - (z - 48) * 0.8;
        const dist = (x - 94 - 0.075 * y) * 0.8 + (z - 48) * 0.6;
        const lobe = fade(66, 32, Math.abs(tangent));
        const area = lobe * fade(49, 8, Math.abs(y));
        const push = area * 6 * Math.log1p(Math.exp((dist + 4) / 6));
        pos[i] -= Math.sign(pos[i]) * 0.00066 * push;
        pos[i + 2] -= 0.00076 * push;
      }
    map.set(p, meshData.style);
    p.attributes.POSITION = g.add(new Float32Array(pos));
    p.attributes.TEXCOORD_0 = g.add(new Float32Array(uv), "VEC2");
    p.attributes.JOINTS_0 = g.add(new Uint16Array(j), "VEC4");
    p.attributes.WEIGHTS_0 = g.add(new Float32Array(w), "VEC4");

    p.indices = g.add(
      (pos.length / 3 > 65535 ? Uint32Array : Uint16Array).from(idx),
      "SCALAR",
    );
    g.normals(p);
  }
}
