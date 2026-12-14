// Hair study B. Control cage lengths in mm relative to the face pivot.
// +X is the illustration's right, +Y goes down the sheet, +Z is forward.
// The fourth control coordinate is the half-width of a tapered lock.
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
function paste(to, from) {
  const off = to.pos.length / 3;
  for (const key of ["pos", "uv", "j", "w"])
    for (const p of from[key]) to[key].push(p);
  for (const i of from.idx) to.idx.push(i + off);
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
function gather(g, p) {
  const out = mesh(),
    u = g.data(p.attributes.TEXCOORD_0);
  const map = new Map(),
    idx = g.data(p.indices);
  const attrs = [
    ["pos", "POSITION", 3],
    ["uv", "TEXCOORD_0", 2],
    ["j", "JOINTS_0", 4],
    ["w", "WEIGHTS_0", 4],
  ].map(([a, b, c]) => [a, g.data(p.attributes[b]), c]);
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i];
    if (Math.floor(u[a * 2] * 8) + 8 * Math.floor((1 - u[a * 2 + 1]) * 4) < 4)
      continue;
    for (let k = i; k < i + 3; k++) {
      const j = idx[k];
      if (!map.has(j)) {
        map.set(j, map.size);
        for (const [dest, v, n] of attrs)
          out[dest].push(...v.subarray(j * n, j * n + n));
      }
      out.idx.push(map.get(j));
    }
  }
  return out;
}
export function hairB(g, lod) {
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
  const { Crown, Fringe, Temples, Mantle, Wisps } = groups;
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
    const rows = Math.ceil((points.length - 1) * (game ? 3.55 : 6.2) * detail),
      n = detail < 0.89 ? (game ? 6 : 8) : game ? 8 : 14;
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
        roll * (0.5 - cos(t * PI)) + 0.085 * sin(6 * t + tile),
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
            r * thickness * (dep * (1 - 0.27 * w * w) + 0.09 * w * w),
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
  const N = game ? 48 : 80,
    M = game ? 16 : 25;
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
              1.12 * fade(-0.41, 0.74, c) -
              0.67 * Math.exp(-(((c + 0.04) / 0.405) ** 2)));
      const r = sin(b) * (1 + 0.014 * sin(a * 12 + 2 * b));
      vertex(
        Crown,
        V(100 * r * s, 1707 + 133 * cos(b), -14 + 122 * r * c),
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
  const B = (a, ...rest) => lock(Fringe, a, ...rest);
  const F = [0, 0, 1],
    R = [0, 0, -1];
  // Off-centre part and cadenced forelock drawn from reference sheet 01.
  B(
    [
      [-13, -130, 38, 4],
      [-11, -118, 79, 14],
      [-9, -90, 102, 21],
      [-4, -60, 106, 27],
      [0, -30, 105, 24],
      [1, -10, 103, 13],
      [3, 5, 98, 5],
      [11, 19, 93, 0.14],
    ],
    0,
    F,
    "static",
    0.255,
    0.135,
  );
  B(
    [
      [-21, -107, 74, 1],
      [-24, -72, 94, 7],
      [-23, -41, 101, 7],
      [-17, -19, 103, 6],
      [-9, 1, 101, 2.5],
      [1, 14, 97, 0.12],
    ],
    3,
    F,
    "static",
    0.31,
    0,
    0.9,
  );
  B(
    [
      [-12, -119, 71, 0.3],
      [-20, -96, 95, 3],
      [-21, -61, 105, 4],
      [-14, -30, 108, 3],
      [-7, -8, 106, 0.9],
      [3, 10, 99, 0.12],
    ],
    2,
    F,
    "static",
    0.23,
    0.03,
    0.76,
  );
  // Fold at the root.
  B(
    [
      [-14, -104, 75, 0.1],
      [-11, -115, 80, 3],
      [-11, -126, 69, 6],
      [-6, -134, 56, 8],
      [6, -139, 42, 6],
      [24, -130, 27, 0.15],
    ],
    0,
    [0.1, 0.75, 1],
    "static",
    0.5,
    0.1,
  );
  for (const s of [-1, 1]) {
    const reflect = (pts) =>
      pts.map(([x, y, z, r]) => {
        const curl = fade(95, 505, y);
        const rise = fade(164, 570, y);
        const swing = sin(0.021 * y + 0.015 * z + 0.1 * x);
        return [
          s * x + curl * (13 * swing),
          y - 18 * rise + s * (14 * curl * cos(0.024 * y + 0.01 * x)),
          z + curl * 9 * s * sin(0.02 * x + 0.05 * y),
          r,
        ];
      });
    const make = (
      m,
      pts,
      tile = 0,
      f = F,
      mode = "static",
      depth = 0.3,
      twist = 0.1,
      k = 1,
    ) =>
      lock(
        m,
        reflect(pts),
        tile,
        [s * f[0], f[1], f[2]],
        mode,
        depth,
        s * twist,
        k,
      );
    const fringe = (pts, ...opts) => make(Fringe, pts, ...opts);
    const back = (pts, tile = 0, z = -1, depth = 0.41, twist = 0.28, k = 1) =>
      make(Mantle, pts, tile, [0.24, 0, z], "locks", depth, twist, k);
    const wisp = (
      pts,
      tile = 0,
      face = [0.4, 0, -1],
      mode = "locks",
      depth = 0.44,
    ) => make(Wisps, pts, tile, face, mode, depth, 0.25, 0.87);
    const start = -12 * s;
    make(
      Crown,
      [
        [start, -132, 32, 9],
        [26, -127, 40, 20],
        [62, -106, 33, 25],
        [86, -75, 26, 26],
        [93, -34, 20, 29],
        [101, -11, -11, 10],
        [125, -3, -46, 0.1],
      ],
      0,
      [0.42, 0.63, 0.76],
      "static",
      0.35,
      0.28,
    );
    make(
      Crown,
      [
        [start, -128, 15, 5],
        [38, -124, 1, 22],
        [67, -104, -16, 25],
        [92, -79, -29, 25],
        [100, -41, -45, 22],
        [113, 9, -57, 11],
        [148, 54, -71, 0.14],
      ],
      3,
      [0.6, 0.44, -0.52],
      "static",
      0.42,
      0.3,
    );
    fringe(
      [
        [start, -122, 48, 3],
        [28, -112, 70, 16],
        [56, -89, 71, 29],
        [71, -52, 68, 31],
        [80, -19, 55, 18],
        [102, 4, 30, 0.13],
      ],
      3,
      [0.48, 0, 1],
      "static",
      0.36,
      0.18,
    );
    fringe(
      [
        [start, -124, 63, 0.2],
        [22, -113, 88, 14],
        [33, -78, 101, 24],
        [45, -49, 98, 23],
        [61, -25, 92, 19],
        [82, -11, 79, 15],
        [107, -5, 59, 6],
        [124, -10, 37, 0.12],
      ],
      0,
      [0.35, 0.22, 1],
      "static",
      0.39,
      0.17,
    );
    fringe(
      [
        [19, -104, 80, 2],
        [29, -72, 98, 12],
        [38, -42, 99, 14],
        [52, -22, 92, 12],
        [71, -4, 80, 9],
        [91, 6, 59, 6],
        [108, 9, 34, 0.2],
      ],
      s < 0 ? 0 : 3,
      [0.18, 0, 1],
      "static",
      0.28,
      0.13,
    );
    fringe(
      [
        [16, -102, 87, 1],
        [19, -73, 96, 7],
        [24, -47, 99, 10],
        [31, -28, 98, 8],
        [44, -16, 94, 4],
        [59, -8, 83, 0.12],
      ],
      0,
      [0.25, 0, 1],
      "static",
      0.28,
      0.14,
    );
    fringe(
      [
        [32, -90, 105, 0.2],
        [38, -69, 108, 2],
        [48, -47, 106, 3],
        [65, -24, 98, 3],
        [84, -11, 86, 2],
        [104, -7, 70, 0.15],
      ],
      2,
      F,
      "static",
      0.33,
      0.11,
      0.84,
    );
    fringe(
      [
        [start, -115, 69, 0.3],
        [14, -105, 82, 3],
        [24, -94, 96, 5],
        [41, -69, 108, 4],
        [58, -42, 100, 3],
        [81, -24, 89, 0.15],
      ],
      0,
      F,
      "static",
      0.26,
      0.14,
      0.88,
    );
    // Two short cheek pieces tucked in front of the ear.
    fringe(
      [
        [81, -50, 48, 5],
        [85, -16, 41, 15],
        [82, 12, 45, 15],
        [74, 31, 55, 11],
        [62, 42, 64, 7],
        [46, 51, 70, 0.15],
      ],
      3,
      [0.66, 0, 0.85],
      "static",
      0.43,
      0.38,
    );
    fringe(
      [
        [87, -36, 24, 3],
        [88, -1, 35, 11],
        [84, 32, 44, 12],
        [74, 51, 54, 9],
        [59, 61, 61, 6],
        [44, 65, 67, 0.13],
      ],
      0,
      [0.63, 0, 0.9],
      "static",
      0.42,
      0.32,
    );
    fringe(
      [
        [90, -30, 38, 0.2],
        [87, -8, 49, 5],
        [83, 10, 56, 4],
        [75, 31, 64, 3],
        [62, 43, 69, 0.1],
      ],
      2,
      F,
      "static",
      0.29,
      0.31,
      0.74,
    );
    fringe(
      [
        [92, -41, -24, 5],
        [99, -17, -26, 13],
        [116, -1, -47, 11],
        [135, 12, -61, 6],
        [158, 12, -78, 0.15],
      ],
      3,
      [0.72, 0, 0.88],
      "static",
      0.44,
      0.23,
    );
    fringe(
      [
        [84, -23, 12, 1],
        [86, 7, 27, 14],
        [83, 36, 32, 17],
        [72, 56, 43, 11],
        [55, 66, 52, 0.13],
      ],
      1,
      [0.53, 0, 0.83],
      "static",
      0.52,
      0.25,
    );
    make(
      Temples,
      [
        [81, -36, -22, 1],
        [93, 9, -43, 15],
        [91, 58, -38, 16],
        [96, 104, -37, 11],
        [111, 145, -42, 0.18],
      ],
      3,
      [0.33, 0, 1],
      "static",
      0.56,
      0.1,
    );
    make(
      Temples,
      [
        [81, -8, -30, 1],
        [98, 39, -59, 15],
        [112, 85, -50, 14],
        [131, 128, -59, 7],
        [133, 163, -84, 0.18],
      ],
      0,
      [0.48, 0, 1],
      "static",
      0.47,
      0.32,
    );
    // Loose, open loops around the ornament and temple.
    fringe(
      [
        [74, -78, 41, 0.3],
        [98, -43, 34, 4],
        [122, -10, 15, 4],
        [153, 15, -5, 3],
        [169, 42, -20, 2],
        [158, 64, -37, 1],
        [137, 61, -55, 0.1],
      ],
      0,
      [0.45, 0, 0.97],
      "static",
      0.57,
      0.11,
      0.82,
    );
    fringe(
      [
        [88, -55, 33, 0.3],
        [105, -18, 29, 2],
        [143, 15, 18, 1.6],
        [157, 44, 6, 1],
        [154, 62, -18, 0.12],
      ],
      2,
      F,
      "static",
      0.53,
      0.16,
      0.7,
    );
    // Long S lock draped in front of the shoulder.
    make(
      Temples,
      [
        [83, -16, 21, 2],
        [84, 34, 18, 14],
        [73, 81, 18, 14],
        [72, 111, 28, 13],
        [69, 148, 63, 13],
        [65, 177, 101, 13],
        [83, 207, 131, 14],
        [102, 248, 153, 13],
        [88, 290, 152, 11],
        [60, 319, 159, 10],
        [49, 358, 148, 8],
        [56, 384, 136, 5],
        [83, 395, 123, 0.12],
      ],
      0,
      [0.2, 0, 0.97],
      "temple",
      0.33,
      0.49,
    );
    make(
      Temples,
      [
        [92, 31, 18, 0.15],
        [86, 66, 20, 4],
        [85, 110, 30, 6],
        [82, 150, 68, 7],
        [91, 188, 113, 7],
        [118, 235, 144, 6],
        [114, 270, 149, 5],
        [94, 296, 153, 4],
        [70, 314, 156, 0.1],
      ],
      2,
      F,
      "temple",
      0.4,
      0.35,
      0.77,
    );
    wisp(
      [
        [83, 79, 21, 0.2],
        [73, 117, 32, 2],
        [61, 153, 73, 2],
        [67, 190, 124, 2],
        [90, 226, 152, 2],
        [85, 264, 159, 1.2],
        [51, 313, 156, 0.1],
      ],
      2,
      F,
      "temple",
    );
    // Inner curtain, broad lower mass and two overlapping combed curls.
    back(
      [
        [33, -87, -87, 9],
        [54, -29, -98, 49],
        [69, 54, -94, 54],
        [77, 119, -101, 64],
        [87, 186, -139, 68],
        [118, 256, -164, 71],
        [157, 339, -166, 55],
        [117, 402, -156, 44],
        [69, 468, -143, 23],
        [77, 511, -131, 12],
        [117, 539, -126, 0.2],
      ],
      1,
      1,
      0.57,
    );
    back(
      [
        [24, -95, -98, 9],
        [31, -19, -123, 47],
        [22, 64, -118, 60],
        [28, 162, -143, 64],
        [42, 263, -177, 73],
        [63, 342, -186, 75],
        [33, 421, -182, 56],
        [41, 501, -169, 36],
        [18, 575, -184, 19],
        [28, 601, -172, 6],
        [50, 612, -156, 0.2],
      ],
      3,
      -1,
      0.55,
    );
    back(
      [
        [87, -55, -36, 3],
        [100, 25, -65, 20],
        [112, 117, -90, 27],
        [155, 216, -122, 31],
        [207, 291, -107, 34],
        [220, 344, -88, 29],
        [207, 411, -78, 25],
        [163, 476, -65, 22],
        [155, 518, -56, 16],
        [176, 551, -58, 9],
        [210, 557, -68, 0.12],
      ],
      0,
      1,
      0.48,
      0.54,
    );
    back(
      [
        [84, -14, -54, 2],
        [91, 70, -60, 21],
        [94, 148, -121, 24],
        [124, 218, -153, 28],
        [176, 288, -147, 30],
        [189, 346, -117, 34],
        [155, 415, -98, 30],
        [131, 484, -88, 18],
        [136, 532, -79, 9],
        [171, 557, -74, 0.12],
      ],
      3,
      1,
      0.38,
      0.52,
    );
    back(
      [
        [93, 77, -74, 0.2],
        [118, 150, -98, 19],
        [173, 229, -91, 22],
        [231, 281, -103, 18],
        [253, 351, -121, 20],
        [232, 416, -130, 19],
        [187, 465, -119, 14],
        [194, 506, -97, 11],
        [230, 520, -73, 5],
        [257, 503, -67, 0.12],
      ],
      2,
      1,
      0.45,
      0.74,
    );
    back(
      [
        [99, 40, -93, 0.12],
        [127, 122, -86, 10],
        [153, 173, -90, 16],
        [173, 203, -103, 15],
        [192, 245, -118, 14],
        [189, 292, -122, 10],
        [169, 336, -128, 6],
        [138, 367, -132, 0.12],
      ],
      2,
      1,
      0.35,
      0.4,
    );
    wisp(
      [
        [87, 43, -52, 0.25],
        [114, 84, -77, 3],
        [155, 124, -91, 5],
        [184, 145, -93, 5],
        [213, 174, -101, 5],
        [220, 204, -106, 4],
        [209, 226, -108, 2],
        [195, 238, -118, 0.2],
      ],
      2,
      [0.16, 0, 1],
    );
    // Hair crossing over the back center, long body tapering into a scythe.
    back(
      [
        [6, -135, -12, 4],
        [31, -118, -77, 34],
        [48, -66, -121, 39],
        [52, 7, -137, 36],
        [29, 97, -156, 36],
        [16, 174, -201, 36],
        [51, 257, -246, 33],
        [88, 322, -271, 29],
        [65, 383, -271, 27],
        [24, 431, -263, 22],
        [-12, 476, -252, 21],
        [-19, 536, -243, 15],
        [19, 587, -211, 7],
        [56, 596, -199, 0.12],
      ],
      0,
      -1,
      0.44,
      0.5,
    );
    back(
      [
        [51, -112, -52, 3],
        [79, -76, -93, 22],
        [88, -2, -106, 32],
        [89, 79, -119, 33],
        [104, 162, -158, 31],
        [154, 231, -201, 38],
        [193, 314, -205, 39],
        [160, 377, -209, 37],
        [110, 449, -207, 28],
        [121, 498, -182, 23],
        [158, 544, -175, 16],
        [169, 575, -169, 10],
        [143, 594, -140, 0.12],
      ],
      3,
      -1,
      0.46,
      0.52,
    );
    back(
      [
        [74, -56, -94, 1],
        [80, 39, -131, 12],
        [90, 112, -144, 20],
        [126, 196, -198, 26],
        [180, 261, -236, 24],
        [187, 312, -246, 22],
        [160, 364, -246, 23],
        [102, 413, -261, 22],
        [72, 460, -250, 19],
        [74, 502, -245, 14],
        [109, 534, -223, 8],
        [146, 520, -209, 0.12],
      ],
      0,
      -1,
      0.38,
      0.65,
    );
    back(
      [
        [77, 5, -105, 3],
        [101, 92, -121, 11],
        [136, 169, -142, 19],
        [192, 236, -163, 23],
        [255, 298, -157, 24],
        [277, 359, -145, 20],
        [253, 409, -139, 15],
        [212, 435, -135, 8],
        [186, 434, -141, 0.12],
      ],
      0,
      -1,
      0.47,
      0.58,
    );
    wisp(
      [
        [119, 159, -139, 0.3],
        [171, 213, -183, 6],
        [235, 248, -209, 13],
        [262, 289, -219, 13],
        [253, 349, -233, 13],
        [203, 419, -238, 10],
        [197, 470, -220, 6],
        [234, 492, -185, 0.2],
      ],
      0,
    );
    wisp(
      [
        [194, 268, -184, 0.2],
        [248, 304, -204, 4],
        [281, 354, -216, 4],
        [292, 401, -190, 4],
        [273, 458, -156, 3],
        [239, 477, -146, 0.12],
      ],
      2,
    );
    wisp(
      [
        [86, 24, -109, 0.3],
        [90, 91, -135, 5],
        [106, 157, -172, 9],
        [142, 222, -226, 9],
        [164, 276, -258, 9],
        [153, 331, -254, 7],
        [122, 392, -252, 3],
        [111, 449, -244, 0.12],
      ],
      2,
    );
    wisp(
      [
        [52, -76, -104, 0.2],
        [62, 3, -141, 7],
        [53, 94, -157, 11],
        [42, 169, -199, 11],
        [58, 232, -252, 13],
        [99, 301, -277, 11],
        [118, 352, -269, 10],
        [99, 391, -266, 5],
        [64, 415, -260, 0.2],
      ],
      0,
    );
    wisp(
      [
        [130, 338, -221, 0.2],
        [152, 399, -227, 2],
        [125, 458, -222, 4],
        [85, 495, -246, 5],
        [63, 543, -240, 4],
        [72, 583, -221, 3],
        [88, 598, -193, 0.2],
      ],
      2,
    );
    wisp([
      [70, -55, -89, 0.2],
      [89, 28, -102, 7],
      [135, 104, -111, 11],
      [182, 158, -120, 11],
      [195, 199, -132, 10],
      [181, 230, -136, 8],
      [173, 286, -142, 4],
      [175, 312, -161, 0.2],
    ]);
    wisp(
      [
        [98, 32, -74, 0.2],
        [139, 111, -92, 3],
        [195, 167, -113, 3],
        [211, 193, -122, 2],
        [187, 242, -134, 0.12],
      ],
      2,
    );
    wisp([
      [112, 119, -105, 0.3],
      [176, 199, -135, 8],
      [248, 257, -131, 10],
      [275, 311, -123, 9],
      [270, 361, -107, 8],
      [230, 409, -100, 7],
      [199, 451, -112, 6],
      [204, 483, -124, 5],
      [235, 491, -130, 0.12],
    ]);
    wisp(
      [
        [168, 227, -123, 0.2],
        [240, 282, -117, 3],
        [282, 339, -109, 3],
        [277, 381, -95, 2],
        [249, 411, -85, 0.2],
      ],
      2,
    );
    wisp([
      [129, 187, -133, 0.2],
      [202, 277, -135, 7],
      [264, 344, -124, 12],
      [282, 408, -129, 10],
      [268, 473, -110, 9],
      [234, 498, -90, 5],
      [203, 496, -97, 0.12],
    ]);
    wisp(
      [
        [167, 301, -214, 0.2],
        [164, 375, -237, 7],
        [131, 421, -251, 7],
        [95, 469, -271, 7],
        [93, 521, -259, 6],
        [121, 562, -233, 4],
        [160, 565, -215, 0.2],
      ],
      2,
    );
  }
  // Additional free tails cross the central curtain, rotating towards the back.
  lock(
    Mantle,
    [
      [44, -73, -130, 0.15],
      [43, 2, -149, 11],
      [28, 89, -167, 16],
      [-6, 171, -214, 23],
      [-55, 228, -241, 25],
      [-122, 303, -262, 26],
      [-132, 372, -266, 23],
      [-105, 439, -264, 19],
      [-39, 487, -274, 18],
      [-27, 550, -256, 14],
      [-65, 583, -209, 7],
      [-100, 583, -187, 0.17],
    ],
    0,
    R,
    "locks",
    0.4,
    0.42,
  );
  lock(
    Mantle,
    [
      [-3, 99, -177, 0.1],
      [1, 155, -204, 12],
      [37, 224, -231, 17],
      [39, 305, -254, 21],
      [-16, 371, -277, 27],
      [-24, 435, -263, 25],
      [12, 497, -283, 23],
      [56, 530, -243, 17],
      [82, 581, -208, 11],
      [64, 612, -193, 4],
      [49, 616, -171, 0.12],
    ],
    3,
    R,
    "locks",
    0.4,
    -0.48,
  );
  lock(
    Wisps,
    [
      [64, 259, -289, 0.1],
      [83, 308, -301, 4],
      [67, 365, -306, 6],
      [7, 422, -301, 8],
      [-42, 477, -300, 9],
      [-53, 526, -287, 7],
      [-37, 559, -266, 3],
      [-16, 568, -254, 0.12],
    ],
    2,
    R,
    "locks",
    0.3,
    -0.24,
    0.8,
  );
  // Pulled-back twist woven in three passes below each wing on sheet 03.
  for (const side of [-1, 1]) {
    for (let layer = 0; layer < 3; layer++) {
      const strand = [];
      for (let k = 0; k <= 13; k++) {
        const t = k / 13,
          h = 2.094 * layer + 4.1 * t * PI,
          b = 1.29 * t + 0.23;
        const r = sin(PI * t);
        strand.push([
          side * ((120 + 3 * cos(h)) * cos(b) + 8),
          -12 + 38 * t + 9 * r * sin(h),
          -(149 + 3 * r * cos(h)) * sin(b) - 19,
          3 + 4.7 * r,
        ]);
      }
      lock(
        Crown,
        strand,
        layer === 0 ? 3 : 0,
        [side * 0.6, 0.36, -1],
        "static",
        0.71,
        0.12,
        0.75,
      );
    }
  }
  // Fine crown sweep and a diagonal overcrossing break the mirrored centre.
  B(
    [
      [-13, -114, 86, 0.2],
      [-12, -100, 104, 1.6],
      [-4, -81, 113, 2.7],
      [16, -61, 115, 2.8],
      [36, -46, 112, 1.8],
      [56, -41, 108, 0.13],
    ],
    2,
    F,
    "static",
    0.42,
    0,
    1.02,
  );
  lock(
    Mantle,
    [
      [-4, -138, -11, 1],
      [-13, -107, -88, 27],
      [-15, -49, -141, 35],
      [-6, 33, -162, 34],
      [18, 111, -188, 33],
      [58, 188, -228, 29],
      [80, 251, -262, 31],
      [67, 316, -295, 29],
      [7, 384, -294, 29],
      [-43, 445, -281, 23],
      [-63, 507, -277, 21],
      [-54, 557, -252, 15],
      [-21, 593, -237, 7],
      [15, 602, -224, 0.13],
    ],
    0,
    R,
    "locks",
    0.41,
    0.36,
  );
  for (const m of g.json.meshes) {
    if (!m.name.startsWith("Hair_")) continue;
    const p = m.primitives[0],
      meshData = game ? gather(g, p) : groups[m.name.slice(5)];
    if (game) for (const part of Object.values(groups)) paste(meshData, part);
    const { pos, uv, j, w, idx } = meshData;
    if (pos.length / 3 >= 65535) throw Error("Hair B exceeds 16-bit budget");
    p.attributes.POSITION = g.add(new Float32Array(pos));
    p.attributes.TEXCOORD_0 = g.add(new Float32Array(uv), "VEC2");
    p.attributes.JOINTS_0 = g.add(new Uint16Array(j), "VEC4");
    p.attributes.WEIGHTS_0 = g.add(new Float32Array(w), "VEC4");

    p.indices = g.add(new Uint16Array(idx), "SCALAR");
    g.normals(p);
  }
}
