// Serena 081 • hair ornaments in head-local mm. +x out, +y down, +z front.
// Primary assembly/control data: jewel-design.json. Project in the same
// space as 07, verify the side-seat against 13/14, keep two drops as in 03.
import { readFileSync, writeFileSync } from "node:fs";
const design = JSON.parse(
  readFileSync(new URL("./jewel-design.json", import.meta.url), "utf8"),
);
import { Vector3 } from "three";
const { sin, cos, PI, min, max } = Math;
const V = (...a) => new Vector3(...a);
const unit = (x) => max(0, min(1, x));
const fade = (a, b, x) => {
  const t = unit((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Take the north-east profile from the editable cutting drawing. The three
// linked quadrants reuse its knots. Restrict the input to two cubic spans,
// preserving their order rather than approximating flattened paths.
function readCut(id) {
  const xml = readFileSync(
    new URL("../../assets/characters/v080/svg/jewel-cut.svg", import.meta.url),
    "utf8",
  );
  const tag = xml.match(
    new RegExp('<path\\s+[^>]*\\bid="' + id + '"[^>]*>'),
  )?.[0];
  const tokens =
    tag
      ?.match(/\sd="([^"]+)"/)?.[1]
      .match(/[a-zA-Z]|[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g) ?? [];
  function requireCut(test) {
    if (!test)
      throw new Error(
        id +
          " requires M C C L0 0 Z; keep the north and east tips on their axes.",
      );
  }
  let base = [0, 0];
  const readPoint = (relative) => {
    const pt = base.map((x) => Number(tokens.shift()) + (relative ? x : 0));
    requireCut(pt.every(Number.isFinite));
    return pt;
  };
  requireCut(/^m$/i.test(tokens.shift()));
  const knots = [readPoint(false)];
  base = knots[0];
  let cmd;
  for (let j = 0; j < 2; j++) {
    if (/^c$/i.test(tokens[0])) cmd = tokens.shift();
    requireCut(cmd);
    for (let k = 0; k < 3; k++) knots.push(readPoint(cmd === "c"));
    base = knots.at(-1);
  }
  requireCut(knots[0][0] === 0 && base[1] === 0);
  for (let i = 1; i < knots.length; i++)
    requireCut(
      knots[i][0] >= knots[i - 1][0] && knots[i][1] >= knots[i - 1][1],
    );
  return knots;
}
const bezelCut = readCut("rim-cut"),
  stoneCut = readCut("stone-cut");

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
export function ornaments(g) {
  const p = g.json.meshes.find((m) => m.name === "Aster_Wings").primitives[0];
  const joints = g.json.skins[0].joints.map((i) => g.json.nodes[i].name);
  const { pos, uv, j, w, idx } = mesh();
  const curves = [],
    groups = [];
  for (const s of [-1, 1]) {
    const side = s > 0 ? "L" : "R";
    const tag = (name) => name + " · " + side;
    function guide(name, knots, cyclic = false) {
      const points = knots.map(([x, y, z, r = 0.2]) =>
        [s * x, 1700 - y, z, r].map((v) => Number((v / 1000).toFixed(7))),
      );
      curves.push({ name: tag(name), points, cyclic });
    }
    function section(name) {
      const prev = groups.at(-1);
      if (prev) prev.count = pos.length / 3 - prev.start;
      groups.push({ name: tag(name), start: pos.length / 3 });
    }
    let bone = joints.indexOf("head");
    function pt(v, tile, u = 0.5, h = 0.5) {
      const i = pos.length / 3;
      pos.push((s * v.x) / 1000, 1.7 - v.y / 1000, v.z / 1000);
      uv.push(
        ((tile % 8) + 0.021 + 0.958 * unit(u)) / 8,
        1 - (Math.floor(tile / 8) + 0.021 + 0.958 * unit(h)) / 4,
      );
      j.push(bone, 0, 0, 0);
      w.push(1, 0, 0, 0);
      return i;
    }
    function tri(a, b, c) {
      if (s < 0) idx.push(a, c, b);
      else idx.push(a, b, c);
    }
    const quad = (a, b, c, d) => {
      tri(a, b, c);
      tri(a, c, d);
    };
    // A slightly domed palette of quills around a single attachment.
    // Taper each feather by a different amount towards its own tilted tip.
    function plume({ name, points, tile, roll = 0 }) {
      section(name);
      guide(name, points);
      const sides = 14,
        steps = 26;
      let prev;
      for (let k = 0; k <= steps; k++) {
        const t = k / steps,
          [x, y, z, r] = curve(points, t);
        const dir = V(...curve(points, t + 0.005))
          .sub(V(...curve(points, t - 0.005)))
          .normalize();
        const normal = V(0.72, 0.01, 0.67).applyAxisAngle(
          dir,
          roll * (t - 0.15),
        );
        const across = dir.clone().cross(normal).normalize();
        const depth = across.clone().cross(dir);
        const ring = [];
        for (let i = 0; i < sides; i++) {
          const a = (i * 2 * PI) / sides;
          const h = 1 - Math.abs(cos(a));
          // Faceted fold in the vane, sharper on the centre rib than at the edges.
          const d = 0.33 * sin(a) * (0.43 + 0.57 * h ** 1.7);
          ring.push(
            pt(
              V(x, y, z)
                .addScaledVector(across, r * cos(a))
                .addScaledVector(depth, r * d),
              tile,
              0.5 + 0.498 * cos(a),
              tile === 6 ? t : t ** 0.77,
            ),
          );
        }
        if (k)
          for (let i = 0; i < sides; i++) {
            const l = (i + 1) % sides;
            quad(prev[i], prev[l], ring[l], ring[i]);
          }
        prev = ring;
      }
    }
    for (const feather of design.plumes) plume(feather);
    // Side-local coordinates. The vertical tips sweep very slightly
    // outward towards the lower point. Keep the bezel and stone on the
    // same continuously curving surface, including at oblique angles.
    const at = (x, y, d) => {
      const [X, Y, Z] = design.seat;
      // Clearance measured against Hair_Fringe in bind pose. Curl the
      // lower tine forward over the temple and taper the tip thickness.
      const lift =
        4 * fade(1, 24, -x) +
        4 * fade(13, 39, y) +
        4.8 * fade(0, 7, x) * (1 - fade(12, 26, x)) +
        (s < 0
          ? (2.2 + 1.8 * fade(0, 35, y)) * (1 - fade(2, 34, Math.abs(x)))
          : 0);
      const bevel = d * (1 - 0.82 * fade(23, 40, Math.abs(y)));
      return V(
        X +
          0.69 * x +
          6.5 * fade(2, 25, -x) +
          0.6 * bevel +
          0.062 * y +
          2.5 * fade(15, 29, y),
        Y + y - 0.073 * x,
        Z - 0.93 * x + 0.68 * bevel - 0.028 * y + lift,
      );
    };
    // Model two nested cuts using independent editable cubic profiles.
    function outline(knots, bottom) {
      const arc = [];
      for (let n = 0; n < 2; n++) {
        const [a, b, c, d] = knots.slice(3 * n, 3 * n + 4);
        for (let k = 0; k < 7; k++) {
          const t = k / 7,
            u = 1 - t;
          arc.push(
            a.map(
              (v, i) =>
                u ** 3 * v +
                3 * u * u * t * b[i] +
                3 * u * t * t * c[i] +
                t ** 3 * d[i],
            ),
          );
        }
      }
      arc.push(knots.at(-1));
      const edge = [];
      for (let q = 0; q < 4; q++) {
        for (let k = 0; k < arc.length - 1; k++) {
          const [x, y] = arc[q % 2 ? arc.length - 1 - k : k];
          edge.push([q >= 2 ? -x : x, q === 1 || q === 2 ? -y * bottom : y]);
        }
      }
      return edge;
    }
    const edge = outline(bezelCut, 0.85),
      seat = outline(stoneCut, 1.01);
    const border = (t, d) =>
      edge.map(([x, y], i) =>
        at(x + (seat[i][0] - x) * t, y + (seat[i][1] - y) * t, d),
      );
    const frame = (t0, d0, t1, d1, tile, u0, u1) => {
      const rim = (t, d, u) =>
        border(t, d).map((v) =>
          pt(v, tile, u, unit(0.48 - (v.y + 56) * 0.009)),
        );
      const a = rim(t0, d0, u0),
        b = rim(t1, d1, u1);
      for (let i = 0; i < a.length; i++) {
        const l = (i + 1) % a.length;
        quad(a[i], b[i], b[l], a[l]);
      }
    };
    section("Backplate");
    guide(
      "Backplate",
      border(0, 0).map((v) => v.toArray()),
      true,
    );
    const anchor = pt(at(0, 0, -16), 23, 0.31);
    const backing = border(0, -3).map((v) => pt(v, 23, 0.96));
    for (let i = 0; i < backing.length; i++)
      tri(backing[i], backing[(i + 1) % backing.length], anchor);
    frame(0, -3, 0, 0.15, 23, 0.97, 0.94);
    section("Gilt bezel");
    // Thin oxide edges, pale leading arris, broader ochre inward bevel.
    frame(0, 0.15, 0.07, 0.9, 22, 0.56, 0.67);
    frame(0.07, 0.9, 0.41, 3.4, 6, 0.73, 0.27);
    frame(0.41, 3.4, 0.5, 3.7, 27, 0.32, 0.3);
    frame(0.5, 3.7, 0.88, 2.8, 6, 0.52, 0.96);
    frame(0.88, 2.8, 1, 2.7, 23, 0.9, 0.96);
    guide(
      "Bezel ridge",
      border(0.41, 3.4).map((v) => v.toArray()),
      true,
    );
    section("Aquamarine");
    guide(
      "Aquamarine",
      border(1, 2.7).map((v) => v.toArray()),
      true,
    );
    // Each adjacent face receives its own reflection from the atlas.
    for (let i = 0; i < seat.length; i++) {
      const q = Math.floor((4 * i) / seat.length);
      const vertex = ([x, y]) =>
        pt(
          at(x, y, 2.7),
          7,
          0.5 + x * 0.011,
          [0.68, 0.33, 0.31, 0.64][q] - y * 0.0038,
        );
      const mid = pt(
        at(0, 0, 8.4),
        7,
        [0.485, 0.55, 0.39, 0.449][q],
        [0.59, 0.31, 0.46, 0.556][q],
      );
      tri(vertex(seat[i]), mid, vertex(seat[(i + 1) % seat.length]));
    }
    // Each strand has a fine central wire, pierced beads, fitted collar
    // and a separate fluted fringe. Keep the lip open at the tassel hem.
    function lathe(x, y, z, tile, rings, flutes = 0) {
      const sides = flutes ? 24 : 12;
      let last;
      for (const [h, r, v = 0.5] of rings) {
        const ring = [];
        for (let i = 0; i < sides; i++) {
          const a = (2 * PI * i) / sides,
            f = r * (1 + flutes * sin(6 * a));
          ring.push(
            pt(
              V(x + f * cos(a), y + h, z + f * sin(a)),
              tile,
              flutes
                ? 0.52 + 0.27 * cos(6 * a + 0.32)
                : 0.5 + 0.48 * cos(a + 2.75),
              v,
            ),
          );
        }
        if (last)
          for (let i = 0; i < sides; i++) {
            const l = (i + 1) % sides;
            quad(last[i], ring[i], ring[l], last[l]);
          }
        last = ring;
      }
    }
    bone = joints.indexOf(s === 1 ? "leftTassel" : "rightTassel");
    for (const [q, drop] of design.drops.entries()) {
      const { x, y, z, height: h, radius: r } = drop;
      const label = q ? "Short" : "Long";
      section(label + " chain");
      guide(label + " chain", [
        [x, -46, z, 0.8],
        [x, y, z, 0.8],
        [x, y + 8, z, r * 0.55],
        [x, y + h, z, r],
      ]);
      lathe(x, -46, z, 23, [
        [0, 0.87],
        [y + 46, 0.87],
      ]);
      const n = q ? 7 : 10,
        step = (y + 36) / n;
      for (let k = 0; k < n; k++) {
        const size = (q ? 1.83 : 2.19) * (k % 2 === 0 ? 0.86 : 1);
        lathe(x, -39 + (k + 0.5) * step, z, 6, [
          [-step * 0.48, 0.73],
          [-step * 0.29, size * 0.79],
          [-0.3, size],
          [step * 0.23, size * 0.95],
          [step * 0.47, 0.78],
        ]);
      }
      section(label + " tassel");
      lathe(
        x,
        y,
        z,
        6,
        [
          [5, r * 0.52, 0.92],
          [12, r * 0.61, 0.84],
          [h * 0.73, r * 0.9, 0.46],
          [h, r, 0.12],
          [h + 0.4, 0.23, 0.03],
        ],
        0.122,
      );
      lathe(
        x,
        y,
        z,
        23,
        [
          [h - 0.8, r * 1.02],
          [h + 0.4, r],
          [h + 0.65, 0.2],
        ],
        0.12,
      );
      lathe(x, y, z, 6, [
        [-5, 0.8],
        [-4, r * 0.48],
        [-2.6, r * 0.54],
        [-1.2, r * 0.47],
        [0, r * 0.35],
        [1, r * 0.55],
        [6, r * 0.63],
        [8, r * 0.72],
      ]);
      for (const offset of [1, 4, 7.5]) {
        const rad = r * (0.57 + 0.024 * offset);
        lathe(x, y + offset, z, 23, [
          [-0.68, rad * 0.89],
          [0, rad],
          [0.67, rad * 0.98],
        ]);
      }
    }
  }
  groups.at(-1).count = pos.length / 3 - groups.at(-1).start;
  if (pos.length / 3 >= 65536) throw new Error("Ornament index overflow");
  writeFileSync(
    new URL("../../assets/characters/v081/jewel-guides.json", import.meta.url),
    JSON.stringify({ curves, groups }) + "\n",
  );
  p.attributes.POSITION = g.add(new Float32Array(pos));
  p.attributes.TEXCOORD_0 = g.add(new Float32Array(uv), "VEC2");
  p.attributes.JOINTS_0 = g.add(new Uint16Array(j), "VEC4");
  p.attributes.WEIGHTS_0 = g.add(new Float32Array(w), "VEC4");
  p.indices = g.add(new Uint16Array(idx), "SCALAR");
  g.normals(p);
}
