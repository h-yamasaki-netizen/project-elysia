// Serena 080, SVG edition. The rest-space cage in locks.json is shared by
// Blender, the 2D sheet and the real-time ribbon tessellator below. One
// regular path defines a spine and half widths. A paired path describes
// the two independently editable edges of a broad piece of fringe.
import { readFileSync } from "node:fs";
import { lockSheet } from "./locks-svg.mjs";
import { Vector3 } from "three";
const { sin, cos, PI, min, max } = Math;
const V = (...a) => new Vector3(...a);
const unit = (x) => max(0, min(1, x));
const fade = (a, b, x) => {
  const t = unit((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const toPoint = ([x, y, z]) => V(x, 1700 - y, z);

function mesh() {
  return { pos: [], uv: [], j: [], w: [], idx: [] };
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
  if (lod !== "Master")
    throw Error("Serena 080 needs separate locks and fittings from Master");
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
  function vertex(m, p, tile, u, v, mode, x, y) {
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
  // Lenticular hair ribbon with a low ridge and gently bevelled edges.
  function lock(
    m,
    points,
    tile = 0,
    front = [0, 0, 1],
    mode = "static",
    thickness = 0.32,
    roll = 0,
    detail = 1,
  ) {
    const rows = Math.ceil((points.length - 1) * 6.2 * detail),
      n = detail < 0.89 ? 8 : 14;
    const offset = m.pos.length / 3;
    let prev;
    for (let i = 0; i <= rows; i++) {
      const t = i / rows,
        a = curve(points, t),
        cen = toPoint(a);
      const tang = toPoint(curve(points, t + 0.002))
        .sub(toPoint(curve(points, t - 0.002)))
        .normalize();
      const guide = V(...front);
      if (m === Fringe) guide.y += 1.1 * fade(-32, -118, a[1]);
      let across = guide.cross(tang).normalize();
      if (prev && across.dot(prev) < 0) across.negate();
      prev = across.clone();
      across.applyAxisAngle(
        tang,
        roll * (0.5 - cos(t * PI)) + 0.065 * sin(6 * t + tile),
      );
      const normal = tang.clone().cross(across).normalize();
      const r = max(0.12, a[3]);
      for (let j = 0; j < n; j++) {
        const angle = (j * 2 * PI) / n;
        const w = -cos(angle),
          dep = sin(angle);
        const p = cen
          .clone()
          .addScaledVector(across, r * w)
          .addScaledVector(
            normal,
            r *
              thickness *
              (dep * (1 - 0.37 * w * w) + 0.12 * w * w + 0.052 * sin(PI * w)),
          );
        vertex(m, p, tile, 0.5 + 0.499 * w, t, mode, a[0], a[1]);
        if (i > 0) {
          const k = offset + i * n + j,
            l = offset + i * n + ((j + 1) % n);
          m.idx.push(k - n, k, l, l, l - n, k - n);
        }
      }
    }
  }
  // Scalloped under-cap, laid from the vertex over the nape.
  const N = 80,
    M = 25;
  for (let i = 0; i <= M; i++) {
    let t = i / M;
    for (let j = 0; j <= N; j++) {
      const a = (2 * PI * j) / N,
        c = cos(a),
        s = sin(a),
        b =
          0.007 +
          t *
            (2.36 -
              1.24 * fade(-0.41, 0.74, c) -
              0.67 * Math.exp(-(((c + 0.04) / 0.405) ** 2)));
      const r = sin(b) * (1 + 0.014 * sin(a * 12 + 2 * b));
      vertex(
        Crown,
        V(98 * r * s, 1707 + 129 * cos(b), -14 + 117 * r * c),
        3,
        0.5 + 0.469 * cos(8 * a),
        t,
        "static",
      );
      if (i && j) {
        let k = i * (N + 1) + j;
        Crown.idx.push(k - N - 2, k - 1, k, k, k - N - 1, k - N - 2);
      }
    }
  }
  // Paired rails in the projection of plate 07 (scaled to a 770 px square).
  // Each control row describes both sides and their *independent* depths in
  // millimetres. The ridgeline is offset from the plane between them. Unlike
  // a round sweep this lets the tip fold in front of the outer crest.
  function panel(rails, tile = 0, crest = 5, ridge = 0) {
    const m = Fringe,
      rows = 7 * (rails.length - 1),
      n = 24;
    const start = m.pos.length / 3;
    const place = (x, y, z) =>
      V((x - 385) * 0.565, 1700 - (y - 313) * 0.565, z);
    const guides = (t) => {
      const a = curve(rails, t);
      return [place(...a.slice(0, 3)), place(...a.slice(3))];
    };
    for (let i = 0; i <= rows; i++) {
      const t = i / rows;
      const [left, right] = guides(t);
      const direction = ([a, b]) => a.lerp(b, 0.5);
      const tangent = direction(guides(t + 0.003)).sub(
        direction(guides(t - 0.003)),
      );
      const across = right.clone().sub(left);
      const normal = tangent.cross(across).normalize();
      const depth = crest * min(1, across.length() / 25);
      for (let j = 0; j < n; j++) {
        const angle = (j * 2 * PI) / n,
          x = -cos(angle),
          sigma = 0.5 + 0.5 * x;
        const height =
          sin(angle) *
          (sin(angle) > 0 ? 1 : 0.68) *
          (1 - 0.21 * x * x + ridge * x);
        const p = left
          .clone()
          .lerp(right, sigma)
          .addScaledVector(normal, depth * height);
        vertex(m, p, tile, sigma, t, "static");
        if (!i) continue;
        const u = start + i * n + j,
          v = start + i * n + ((j + 1) % n);
        m.idx.push(u - n, u, v, v, v - n, u - n);
      }
    }
  }

  const filename =
    process.env.SERENA_LOCKS ||
    new URL("../../../assets/characters/v080/svg/locks.json", import.meta.url);
  const { curves, units } = JSON.parse(readFileSync(filename, "utf8"));
  if (units !== "m" || !curves.length) throw Error("Invalid lock design");
  const names = new Set();
  for (const { name, points, group } of curves) {
    if (
      !groups[group] ||
      names.has(name) ||
      points.length < 2 ||
      !points.every(
        (p) => p.length === 4 && p.every(Number.isFinite) && p[3] > 0,
      )
    )
      throw Error("Invalid or duplicate hair curve: " + name);
    names.add(name);
  }
  for (let i = 0; i < curves.length; i++) {
    const {
      name,
      group,
      rail,
      points,
      crest,
      ridge,
      tile,
      front,
      mode,
      thickness,
      roll,
      detail,
    } = curves[i];
    if (rail) {
      const b = curves[++i];
      if (rail !== "a" || b?.rail !== "b" || b.points.length !== points.length)
        throw Error("Mismatched hair rails: " + name);
      const coords = ([x, y, z]) => [
        385 + x / 0.000565,
        313 + (1.7 - y) / 0.000565,
        z * 1000,
      ];
      panel(
        points.map((a, k) => [...coords(a), ...coords(b.points[k])]),
        tile,
        crest,
        ridge,
      );
    } else {
      const local = points.map(([x, y, z, r]) => [
        x * 1000,
        1700 - y * 1000,
        z * 1000,
        r * 1000,
      ]);
      lock(groups[group], local, tile, front, mode, thickness, roll, detail);
    }
  }
  lockSheet(curves);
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
    if (pos.length / 3 >= 65535) throw Error("Hair 080 exceeds 16-bit budget");
    p.attributes.POSITION = g.add(new Float32Array(pos));
    p.attributes.TEXCOORD_0 = g.add(new Float32Array(uv), "VEC2");
    p.attributes.JOINTS_0 = g.add(new Uint16Array(j), "VEC4");
    p.attributes.WEIGHTS_0 = g.add(new Float32Array(w), "VEC4");

    p.indices = g.add(new Uint16Array(idx), "SCALAR");
    g.normals(p);
  }
}
