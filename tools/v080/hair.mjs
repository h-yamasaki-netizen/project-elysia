// Serena 080. Cross-section and UV convention carried forward from 073 B and 074.
// Control cage lengths in mm relative to the face pivot, except for
// paired rails which follow the labelled square on plate 07.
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
  const B = (a, ...rest) => lock(Fringe, a, ...rest);
  const F = [0, 0, 1],
    R = [0, 0, -1];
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
  // Star-shaped parting. A wide central blade falls diagonally between
  // the eyes; the lower blade bends back a little on the other side.
  panel(
    [
      [361, 120, 64, 364, 120, 63],
      [338, 151, 91, 397, 154, 95],
      [330, 195, 103, 413, 204, 108],
      [331, 241, 111, 412, 260, 112],
      [344, 291, 111, 405, 312, 112],
      [364, 330, 109, 412, 349, 108],
      [391, 357, 106, 421, 368, 104],
      [422, 377, 98, 432, 380, 97],
    ],
    0,
    6.8,
    -0.17,
  );
  panel(
    [
      [351, 132, 70, 364, 121, 60],
      [363, 186, 96, 423, 181, 96],
      [376, 235, 102, 427, 244, 100],
      [392, 303, 106, 417, 302, 103],
      [390, 353, 101, 395, 354, 100],
      [371, 375, 99, 372, 375, 99],
    ],
    3,
    5,
    0.1,
  );
  B(
    [
      [-23, -92, 86, 0.2],
      [-30, -62, 102, 2],
      [-29, -32, 109, 3.8],
      [-22, -9, 110, 3],
      [-15, 11, 105, 1.9],
      [-7, 25, 98, 0.1],
    ],
    3,
    F,
    "static",
    0.39,
    -0.08,
  );
  // Tangential silk curl that crosses the top of the brow.
  B(
    [
      [-13, -108, 63, 0.3],
      [-14, -96, 87, 1.7],
      [-11, -77, 105, 2.75],
      [-2, -58, 118, 2.4],
      [10, -43, 120, 1.85],
      [28, -33, 116, 1.06],
      [54, -27, 104, 0.12],
    ],
    2,
    F,
    "static",
    0.46,
    0.11,
  );
  // Face-left wing. The lower tip falls below the outer corner while the
  // upper one catches a thin highlight above it.
  panel(
    [
      [353, 104, 47, 362, 121, 62],
      [292, 126, 62, 350, 155, 82],
      [261, 175, 71, 338, 213, 96],
      [239, 244, 74, 322, 263, 99],
      [226, 302, 67, 299, 303, 93],
      [208, 339, 52, 253, 345, 78],
      [184, 362, 35, 205, 363, 47],
      [176, 361, 31, 177, 362, 32],
    ],
    0,
    7.6,
    0.15,
  );
  panel(
    [
      [342, 103, 49, 361, 120, 66],
      [285, 128, 68, 327, 153, 89],
      [247, 184, 72, 298, 215, 94],
      [223, 252, 69, 264, 270, 88],
      [199, 295, 63, 228, 307, 77],
      [176, 314, 55, 195, 322, 64],
      [168, 322, 52, 169, 323, 52],
    ],
    0,
    6.1,
    0.26,
  );
  // Face-right wing bends outward earlier. Stagger the root and the
  // glancing tip in depth, keeping the upper eyelid clear.
  panel(
    [
      [362, 121, 62, 382, 97, 43],
      [401, 176, 91, 453, 116, 58],
      [420, 228, 99, 490, 174, 72],
      [447, 276, 104, 523, 230, 72],
      [489, 315, 94, 548, 280, 62],
      [530, 339, 78, 572, 313, 56],
      [576, 338, 51, 596, 326, 43],
      [605, 328, 43, 606, 327, 43],
    ],
    0,
    7.8,
    -0.16,
  );
  panel(
    [
      [362, 121, 67, 385, 116, 65],
      [374, 168, 103, 438, 147, 88],
      [392, 210, 111, 476, 191, 89],
      [424, 247, 108, 505, 238, 84],
      [465, 276, 102, 530, 274, 79],
      [517, 292, 88, 550, 294, 75],
      [563, 297, 69, 565, 296, 68],
    ],
    0,
    6.7,
    0.23,
  );
  // Lifted cowlick forms the silhouette above the cleft. The broad crest
  // behind it is a separate ribbon running into the crown.
  B(
    [
      [-12, -107, 60, 1],
      [-13, -122, 52, 7],
      [-6, -132, 41, 9],
      [4, -136, 28, 9],
      [18, -133, 5, 8],
      [42, -116, -16, 0.18],
    ],
    0,
    [0.18, 0.76, 1],
    "static",
    0.39,
    0.21,
  );
  B(
    [
      [-12, -107, 58, 0.2],
      [-1, -116, 68, 6],
      [18, -118, 76, 8],
      [37, -109, 71, 7],
      [56, -87, 67, 5],
      [68, -63, 57, 0.11],
    ],
    0,
    [0.2, 0.61, 1],
    "static",
    0.36,
    0.12,
  );
  B(
    [
      [-12, -107, 58, 0.2],
      [-22, -116, 67, 6],
      [-39, -113, 71, 10],
      [-56, -99, 63, 9],
      [-76, -73, 44, 0.12],
    ],
    0,
    [-0.13, 0.6, 1],
    "static",
    0.34,
    0.16,
  );
  for (const s of [-1, 1]) {
    const strand = (
      m,
      pts,
      tile = 0,
      depth = 0.31,
      twist = 0.18,
      n = [0.36, 0, 1],
      mode = "static",
      detail = 1,
    ) =>
      lock(
        m,
        pts.map(([x, y, z, r]) => [x * s, y, z, r]),
        tile,
        [n[0] * s, n[1], n[2]],
        mode,
        depth,
        s * twist,
        detail,
      );
    const fore = (...args) => strand(Fringe, ...args);
    const root = -13 * s;
    strand(
      Crown,
      [
        [root, -133, 31, 6],
        [26, -126, 31, 19],
        [60, -106, 30, 26],
        [84, -74, 20, 27],
        [94, -37, 11, 22],
        [94, -7, -21, 9],
        [110, 11, -56, 0.1],
      ],
      0,
      0.33,
      0.26,
      [0.5, 0.6, 0.8],
    );
    strand(
      Crown,
      [
        [root, -133, 10, 8],
        [40, -121, 2, 21],
        [69, -104, -13, 25],
        [93, -68, -25, 23],
        [101, -22, -45, 22],
        [103, 6, -63, 11],
        [120, 49, -84, 0.16],
      ],
      3,
      0.36,
      0.28,
      [0.62, 0.5, -0.61],
    );
    // Unequal parting and swept wings, descending to the outer lash line.
    fore(
      [
        [root, -125, 45, 2],
        [29, -111, 62, 21],
        [56, -85, 62, 27],
        [72, -51, 56, 31],
        [81, -16, 43, 19],
        [94, 5, 20, 0.15],
      ],
      3,
      0.31,
      0.15,
      [0.52, 0.1, 1],
    );
    // Fine upper point, bent inward; a lower curved blade passes behind it.
    fore(
      [
        [80, -55, 48, 3],
        [84, -18, 46, 12],
        [82, 7, 48, 11],
        [76, 29, 53, 9],
        [64, 45, 55, 5],
        [45, 56 + 2 * s, 54, 0.12],
      ],
      3,
      0.33,
      0.31,
      [0.6, 0, 0.91],
    );
    fore(
      [
        [90, -34, 22, 1],
        [91, -2, 30, 11],
        [85, 23, 39, 12],
        [78, 46, 50, 7],
        [64, 61, 55, 4],
        [44, 71 - s, 49, 0.12],
      ],
      0,
      0.37,
      0.21,
      [0.66, 0, 0.8],
    );
    fore(
      [
        [85, -19, 47, 0.2],
        [86, 3, 53, 2.3],
        [79, 25, 59, 2],
        [66, 42, 64, 0.12],
      ],
      2,
      0.29,
      0.25,
      F,
      "static",
      0.8,
    );
    // Fill the temple triangle exposed in the first profile turn.
    fore(
      [
        [54, -100, 44, 1],
        [61, -81, 63, 17],
        [67, -59, 66, 18],
        [74, -31, 59, 17],
        [77, -11, 54, 11],
        [87, 4, 28, 3],
        [101, 3, 9, 0.18],
      ],
      3,
      0.37,
      0.12,
      [0.68, 0, 0.76],
    );
    // Close the strip of exposed scalp above the ear, keeping the ear open.
    fore(
      [
        [71, -84, 38, 1],
        [86, -61, 36, 15],
        [94, -32, 24, 20],
        [92, -11, 12, 16],
        [98, -1, -11, 7],
        [112, 7, -41, 0.16],
      ],
      0,
      0.31,
      0.2,
      [0.95, 0, 0.3],
    );
    // A turned-back petal, behind the ear rather than a third cheek spike.
    fore(
      [
        [83, -26, 18, 1],
        [94, -3, 0, 9],
        [104, 2, -30, 10],
        [118, 16, -58, 8],
        [141, 27, -83, 0.12],
      ],
      3,
      0.39,
      0.21,
      [0.81, 0, 0.68],
    );
    fore(
      [
        [90, -59, 28, 0.3],
        [102, -22, 32, 5],
        [119, 7, 32, 3.7],
        [149, 32, 23, 2.6],
        [163, 55, 7, 2.4],
        [160, 75, -4, 2.2],
        [145, 83, -11, 1],
        [135, 80, -22, 0.13],
      ],
      0,
      0.47,
      0.08,
      [0.45, 0, 1],
    );
    fore(
      [
        [89, -53, 33, 0.16],
        [109, -13, 30, 1.3],
        [144, 18, 23, 1.6],
        [159, 42, 13, 1.3],
        [155, 64, -12, 0.12],
      ],
      2,
      0.47,
      0.14,
      F,
      "static",
      0.75,
    );
    fore(
      [
        [74, -53, 52, 1],
        [78, -17, 56, 8],
        [80, 11, 54, 11],
        [72, 44, 43, 10],
        [63, 73, 37, 8],
        [56, 101, 37, 6],
        [47, 124, 44, 3.5],
        [33, 140, 49, 0.13],
      ],
      3,
      0.44,
      -0.17,
      [0.59, 0, 0.83],
    );
    strand(
      Temples,
      [
        [78, -32, -14, 1],
        [85, 11, -41, 13],
        [86, 34, -47, 14],
        [81, 66, -42, 17],
        [69, 111, -16, 12],
        [53, 130, 8, 6],
        [36, 139, 26, 0.11],
      ],
      3,
      0.51,
      0.21,
    );
    strand(
      Temples,
      [
        [79, -38, -16, 1],
        [83, -19, -24, 19],
        [84, 5, -28, 15],
        [79, 25, -46, 11],
        [69, 55, -40, 13],
        [64, 79, -30, 11],
        [58, 108, -16, 3],
        [48, 116, -7, 0.13],
      ],
      1,
      0.59,
      0.17,
      [0.78, 0, 0.64],
    );
    strand(
      Temples,
      [
        [89, -8, -38, 1],
        [94, 40, -53, 19],
        [103, 92, -54, 13],
        [119, 146, -66, 9],
        [143, 176, -99, 0.18],
      ],
      0,
      0.5,
      0.28,
    );
    // Face lock drops vertically past the ear, skims the shoulder, curls out.
    strand(
      Temples,
      [
        [84, -17, 23, 1],
        [81, 24, 32, 11],
        [74, 74, 27, 12],
        [62, 111, 33, 11],
        [56, 150, 56, 11],
        [65, 177, 99, 11],
        [80, 203, 130, 12],
        [92, 223, 144, 11],
        [101, 251, 145, 10],
        [103, 268, 142, 8],
        [88, 284, 137, 6],
        [80, 301, 130, 4],
        [83, 322, 112, 1.8],
        [99, 334, 96, 0.13],
      ],
      0,
      0.31,
      0.45,
      [0.27, 0, 1],
      "temple",
    );
    strand(
      Temples,
      [
        [86, 17, 27, 0.13],
        [82, 66, 30, 4],
        [73, 111, 46, 5],
        [73, 157, 82, 4],
        [93, 204, 131, 5],
        [108, 238, 147, 4],
        [107, 270, 144, 2],
        [91, 286, 138, 0.1],
      ],
      2,
      0.35,
      0.32,
      [0.18, 0, 1],
      "temple",
      0.81,
    );
    strand(
      Wisps,
      [
        [73, 74, 43, 0.14],
        [59, 112, 48, 1.6],
        [55, 149, 78, 1.8],
        [65, 189, 117, 1.4],
        [84, 211, 142, 1.3],
        [97, 243, 155, 0.15],
      ],
      2,
      0.3,
      0.26,
      F,
      "temple",
      0.83,
    );
    // A thin nape curtain stops high, rather than running the entire way
    // to the belt. The outer and inner curls have independent turning points.
    const layer = (points, tile, depth, roll, orient = -1, fine = false) => {
      const strandPhase = points[1][0] * 0.073 + tile * 0.6;
      strand(
        fine ? Wisps : Mantle,
        points.map(([x, y, z, r]) => {
          const amount = fade(55, 460, y);
          const wave = sin(y * 0.014 + strandPhase);
          // Pull the outer waves behind the cape at its white seam.
          // Relax again at the waist. Keep the inner mass and centre braid.
          const seam = fade(77, 173, y) * (1 - fade(237, 368, y));
          const spread = fade(328, 477, y) * (1 - fade(548, 635, y));
          const outer = fade(80, 223, x);
          const taper = fade(46, 147, x);
          return [
            x +
              s * amount * (7 + 10 * wave) -
              seam * taper * (x - 61) * 0.46 +
              spread * outer * 23,
            y +
              s * amount * 16 * cos(strandPhase + 0.013 * y) +
              spread * outer * 13,
            z +
              amount * (8 * s * wave) +
              seam * outer * 15 -
              spread * outer * 14,
            r * (1 - 0.13 * seam * taper - 0.09 * spread * outer),
          ];
        }),
        tile,
        depth,
        roll,
        [0.24, 0, orient],
        "locks",
        fine ? 0.82 : 1,
      );
    };
    layer(
      [
        [35, -83, -82, 5],
        [56, -27, -99, 42],
        [68, 39, -91, 42],
        [74, 131, -115, 53],
        [85, 212, -144, 57],
        [111, 283, -147, 44],
        [113, 329, -145, 31],
        [91, 363, -148, 16],
        [72, 378, -159, 0.15],
      ],
      1,
      0.46,
      0.3,
      1,
    );
    layer(
      [
        [23, -95, -90, 7],
        [29, -22, -120, 41],
        [22, 72, -119, 49],
        [28, 147, -131, 55],
        [38, 241, -154, 48],
        [42, 327, -157, 52],
        [31, 390, -149, 39],
        [14, 437, -140, 19],
        [5, 471, -130, 0.14],
      ],
      3,
      0.44,
      0.37,
    );
    layer(
      [
        [85, -22, -42, 3],
        [93, 37, -64, 20],
        [109, 112, -86, 23],
        [138, 191, -115, 24],
        [175, 264, -123, 25],
        [193, 328, -103, 22],
        [179, 398, -86, 20],
        [144, 470, -65, 16],
        [151, 521, -59, 11],
        [182, 566, -64, 7],
        [204, 570, -82, 0.15],
      ],
      0,
      0.37,
      0.47,
      1,
    );
    layer(
      [
        [73, 12, -61, 0.2],
        [86, 92, -88, 18],
        [93, 154, -125, 21],
        [113, 214, -139, 21],
        [139, 283, -132, 22],
        [138, 343, -114, 21],
        [111, 401, -89, 16],
        [86, 445, -72, 12],
        [83, 485, -62, 7],
        [107, 514, -70, 0.12],
      ],
      3,
      0.42,
      0.52,
      1,
    );
    // The loose hooks end above the bright cape rather than covering it.
    strand(
      Wisps,
      [
        [95, 12, -69, 0.12],
        [101, 51, -85, 8],
        [119, 85, -93, 11],
        [151, 108, -97, 8],
        [174, 129, -94, 8],
        [179, 151, -83, 6],
        [162, 171, -75, 0.12],
      ],
      0,
      0.38,
      0.32,
      [0.28, 0, -1],
      "locks",
      0.83,
    );
    strand(
      Wisps,
      [
        [97, 44, -82, 0.14],
        [110, 74, -101, 4],
        [142, 99, -106, 4],
        [170, 121, -104, 3],
        [182, 147, -99, 2],
        [174, 162, -95, 2],
        [158, 168, -91, 0.14],
      ],
      2,
      0.33,
      0.46,
      [0.3, 0, -1],
      "locks",
      0.77,
    );
    // The upper outer wave starts just behind the hanging drops and leaves
    // a pointed window above the white cape on each side of the portrait.
    strand(
      Mantle,
      [
        [83, -23, -55, 2],
        [91, 27, -53, 12],
        [101, 66, -45, 14],
        [113, 92, -45, 15],
        [134, 112, -49, 13],
        [145, 132, -58, 12],
        [142, 152, -69, 10],
        [121, 177, -79, 6],
        [109, 205, -99, 0.1],
      ],
      3,
      0.51,
      -0.23,
      [0.41, 0, 1],
      "locks",
    );
    strand(
      Mantle,
      [
        [81, 9, -61, 1],
        [92, 49, -67, 9],
        [94, 81, -70, 13],
        [102, 116, -82, 16],
        [123, 145, -88, 17],
        [148, 173, -97, 17],
        [165, 198, -118, 16],
        [168, 230, -122, 12],
        [159, 247, -120, 0.12],
      ],
      0,
      0.44,
      0.26,
      [0.32, 0, 1],
      "locks",
    );
    strand(
      Wisps,
      [
        [101, 76, -25, 0.11],
        [116, 99, -25, 3.5],
        [148, 124, -37, 4.5],
        [158, 148, -41, 3],
        [162, 173, -57, 3],
        [162, 191, -72, 0.13],
      ],
      2,
      0.39,
      0.27,
      [0.38, 0, 1],
      "locks",
    );
    strand(
      Wisps,
      [
        [115, 107, -40, 0.1],
        [147, 145, -54, 4.6],
        [184, 182, -78, 6.5],
        [202, 208, -90, 5.3],
        [207, 233, -96, 3.8],
        [202, 248, -92, 2],
        [187, 255, -84, 0.1],
      ],
      0,
      0.46,
      0.36,
      [0.33, 0, 1],
      "locks",
    );
    // Thin return arc with a window onto the shoulder.
    layer(
      [
        [87, 58, -67, 0.2],
        [110, 131, -83, 7],
        [148, 188, -95, 12],
        [211, 254, -119, 14],
        [246, 308, -133, 12],
        [252, 359, -135, 10],
        [235, 396, -128, 7],
        [204, 421, -108, 3],
        [186, 419, -96, 0.12],
      ],
      2,
      0.38,
      0.38,
      1,
      true,
    );
    layer(
      [
        [87, 49, -61, 0.12],
        [107, 111, -79, 4],
        [149, 161, -81, 6],
        [175, 191, -98, 6],
        [183, 220, -103, 4],
        [163, 251, -112, 0.14],
      ],
      2,
      0.33,
      0.37,
      1,
      true,
    );
    layer(
      [
        [44, -116, -47, 2],
        [76, -78, -91, 23],
        [83, -10, -104, 27],
        [88, 66, -113, 26],
        [108, 145, -151, 25],
        [150, 216, -183, 25],
        [180, 273, -201, 25],
        [168, 338, -201, 23],
        [121, 402, -180, 21],
        [119, 452, -148, 19],
        [147, 506, -125, 12],
        [153, 551, -101, 7],
        [132, 568, -89, 0.13],
      ],
      3,
      0.4,
      0.55,
    );
    layer(
      [
        [80, -57, -85, 2],
        [75, 19, -132, 13],
        [86, 98, -143, 19],
        [113, 172, -182, 22],
        [158, 238, -215, 21],
        [168, 294, -227, 18],
        [142, 342, -247, 16],
        [91, 394, -253, 15],
        [69, 447, -242, 15],
        [82, 489, -213, 8],
        [115, 501, -184, 3],
        [136, 491, -175, 0.1],
      ],
      0,
      0.34,
      0.61,
    );
    layer(
      [
        [53, -67, -107, 2],
        [65, -6, -120, 10],
        [65, 54, -128, 15],
        [56, 123, -145, 19],
        [65, 207, -173, 21],
        [92, 292, -199, 20],
        [95, 351, -196, 18],
        [66, 408, -178, 16],
        [39, 476, -152, 13],
        [38, 517, -149, 8],
        [61, 540, -163, 0.11],
      ],
      1,
      0.41,
      0.41,
      1,
    );
    // Long wave beyond the shoulders. Far edge comes in twice, not one bell.
    layer(
      [
        [81, 5, -105, 1],
        [93, 80, -120, 12],
        [121, 158, -131, 15],
        [172, 227, -156, 20],
        [208, 281, -176, 20],
        [207, 334, -182, 19],
        [177, 384, -153, 17],
        [171, 422, -138, 14],
        [195, 472, -116, 11],
        [222, 499, -115, 6],
        [246, 496, -112, 0.12],
      ],
      0,
      0.4,
      0.43,
    );
    layer(
      [
        [95, 93, -103, 0.1],
        [130, 160, -154, 5],
        [175, 203, -178, 12],
        [233, 249, -190, 11],
        [266, 298, -191, 9],
        [275, 347, -183, 8],
        [257, 396, -188, 7],
        [229, 419, -193, 4],
        [206, 417, -183, 0.13],
      ],
      0,
      0.41,
      0.64,
      -1,
      true,
    );
    layer(
      [
        [130, 189, -118, 0.14],
        [178, 248, -124, 7],
        [225, 318, -152, 16],
        [236, 379, -140, 17],
        [232, 443, -121, 16],
        [221, 495, -114, 13],
        [195, 548, -105, 9],
        [174, 560, -111, 4],
        [164, 555, -128, 0.14],
      ],
      3,
      0.41,
      0.45,
    );
    layer(
      [
        [164, 212, -120, 0.14],
        [224, 273, -147, 4],
        [262, 336, -151, 5],
        [275, 393, -131, 5],
        [260, 441, -109, 4],
        [224, 466, -100, 2],
        [206, 457, -97, 0.14],
      ],
      2,
      0.41,
      0.48,
      -1,
      true,
    );
    layer(
      [
        [101, 42, -81, 0.15],
        [124, 97, -99, 3],
        [166, 144, -130, 4],
        [196, 183, -124, 3],
        [204, 214, -101, 2],
        [186, 244, -97, 0.11],
      ],
      0,
      0.37,
      0.31,
      -1,
      true,
    );
    layer(
      [
        [43, -90, -104, 0.12],
        [52, -1, -130, 6],
        [49, 97, -168, 8],
        [73, 187, -197, 9],
        [102, 274, -243, 11],
        [95, 339, -256, 9],
        [62, 397, -253, 6],
        [46, 454, -229, 0.17],
      ],
      2,
      0.32,
      0.38,
      -1,
      true,
    );
    layer(
      [
        [92, 23, -111, 0.14],
        [97, 91, -141, 5],
        [138, 167, -177, 6],
        [187, 224, -207, 6],
        [208, 273, -221, 5],
        [194, 326, -217, 3],
        [155, 365, -231, 0.11],
      ],
      2,
      0.36,
      0.32,
      -1,
      true,
    );
    layer(
      [
        [62, 318, -157, 0.22],
        [58, 371, -155, 8],
        [38, 446, -149, 12],
        [19, 501, -154, 11],
        [32, 548, -160, 9],
        [66, 574, -153, 4],
        [94, 562, -159, 0.1],
      ],
      3,
      0.37,
      0.57,
      1,
      true,
    );
    layer(
      [
        [93, 311, -183, 0.15],
        [100, 362, -208, 8],
        [67, 412, -239, 10],
        [57, 480, -237, 11],
        [72, 528, -220, 10],
        [101, 575, -183, 7],
        [113, 601, -159, 3],
        [105, 618, -147, 0.1],
      ],
      0,
      0.36,
      0.63,
      -1,
      true,
    );
  }
  // An inner return locks the centre of the parting against the cap.
  lock(
    Mantle,
    [
      [0, -45, -102, 4],
      [5, 59, -133, 27],
      [-8, 142, -165, 31],
      [4, 241, -174, 35],
      [-18, 312, -171, 31],
      [0, 371, -156, 22],
      [34, 429, -135, 8],
      [51, 447, -123, 0.12],
    ],
    3,
    R,
    "locks",
    0.37,
    0.38,
  );
  // Three distinct, staggered overlapping ribbons at the back. The crossing
  // sits below the braid. Offsets and bending radii differ on the two sides.
  const middle = (points, tile = 0, depth = 0.38, roll = 0.3) =>
    lock(Mantle, points, tile, R, "locks", depth, roll);
  middle(
    [
      [-3, -133, -9, 4],
      [28, -111, -75, 27],
      [49, -60, -123, 32],
      [57, 17, -139, 27],
      [54, 94, -160, 29],
      [28, 176, -188, 30],
      [-17, 249, -221, 28],
      [-73, 326, -231, 25],
      [-86, 389, -241, 23],
      [-54, 460, -241, 21],
      [-12, 522, -224, 17],
      [-10, 578, -212, 11],
      [-36, 622, -190, 5],
      [-66, 630, -156, 0.12],
    ],
    0,
    0.36,
    0.59,
  );
  middle(
    [
      [-14, -131, -12, 4],
      [-42, -105, -85, 25],
      [-60, -48, -125, 26],
      [-64, 14, -137, 24],
      [-65, 87, -157, 26],
      [-90, 152, -185, 25],
      [-127, 223, -201, 23],
      [-131, 286, -226, 21],
      [-101, 338, -252, 20],
      [-54, 376, -250, 17],
      [-40, 423, -228, 16],
      [-59, 489, -208, 14],
      [-106, 533, -169, 10],
      [-112, 568, -153, 4],
      [-97, 585, -142, 0.1],
    ],
    3,
    0.36,
    0.43,
  );
  middle(
    [
      [0, -136, -8, 1],
      [-14, -106, -90, 24],
      [-25, -43, -138, 32],
      [-19, 35, -158, 34],
      [3, 107, -180, 29],
      [38, 179, -216, 31],
      [53, 251, -247, 30],
      [22, 322, -264, 28],
      [-18, 385, -263, 25],
      [-33, 445, -258, 22],
      [-7, 507, -249, 18],
      [35, 562, -226, 16],
      [48, 598, -205, 10],
      [39, 627, -182, 5],
      [20, 637, -158, 0.14],
    ],
    0,
    0.38,
    0.43,
  );
  middle(
    [
      [24, 20, -146, 0.12],
      [14, 101, -171, 14],
      [-16, 167, -198, 20],
      [-62, 221, -232, 22],
      [-77, 281, -241, 21],
      [-42, 333, -248, 19],
      [27, 387, -257, 18],
      [72, 443, -248, 17],
      [85, 503, -225, 12],
      [69, 562, -208, 9],
      [39, 596, -176, 3],
      [3, 589, -146, 0.13],
    ],
    0,
    0.34,
    -0.34,
  );
  middle(
    [
      [64, 196, -213, 0.12],
      [89, 258, -246, 15],
      [90, 324, -245, 19],
      [61, 401, -262, 17],
      [13, 464, -264, 14],
      [-2, 506, -256, 11],
      [9, 548, -232, 9],
      [29, 570, -216, 0.12],
    ],
    3,
    0.38,
    0.32,
  );
  middle(
    [
      [-26, -98, -120, 0.12],
      [-35, 3, -158, 3],
      [-19, 73, -175, 5],
      [1, 139, -207, 6],
      [30, 208, -235, 5],
      [38, 265, -263, 3],
      [18, 306, -278, 0.12],
    ],
    2,
    0.36,
    0.46,
  );
  // Root ridges spanning the nape. Some disappear beneath the pulled-back
  // braid while the two broader center locks cross over the knot.
  for (const s of [-1, 1]) {
    const sweep = (a, tile, depth = 0.29, turn = 0.36) =>
      lock(
        Mantle,
        a.map(([x, y, z, w]) => [s * x, y, z, w]),
        tile,
        [s * 0.48, 0, -0.84],
        "locks",
        depth,
        s * turn,
      );
    sweep(
      [
        [12, -132, -14, 1],
        [37, -117, -72, 15],
        [63, -84, -105, 21],
        [77, -39, -116, 26],
        [81, 14, -120, 22],
        [78, 71, -134, 22],
        [68, 125, -163, 20],
        [49, 187, -185, 16],
        [43, 241, -201, 10],
        [43, 271, -219, 0.1],
      ],
      0,
      0.36,
      0.23,
    );
    sweep(
      [
        [6, -135, 1, 1],
        [42, -120, -36, 18],
        [74, -95, -65, 23],
        [92, -55, -83, 20],
        [99, -9, -90, 19],
        [101, 36, -94, 17],
        [99, 84, -105, 16],
        [89, 158, -128, 0.1],
      ],
      3,
      0.35,
      0.24,
    );
    sweep(
      [
        [19, -127, -41, 0.12],
        [47, -102, -102, 3.1],
        [63, -47, -133, 4.1],
        [69, 7, -143, 6.8],
        [65, 77, -162, 7],
        [47, 144, -193, 5],
        [29, 205, -220, 2],
        [2, 248, -241, 0.12],
      ],
      2,
      0.37,
      0.25,
    );
    sweep(
      [
        [55, 164, -187, 0.1],
        [103, 225, -220, 13],
        [139, 291, -244, 18],
        [151, 343, -248, 22],
        [144, 402, -207, 23],
        [132, 453, -167, 22],
        [145, 502, -127, 18],
        [169, 546, -98, 14],
        [193, 567, -73, 9],
        [215, 561, -71, 5],
        [222, 536, -76, 0.16],
      ],
      0,
      0.33,
      0.52,
    );
    sweep(
      [
        [102, 212, -173, 0.1],
        [143, 261, -223, 8],
        [175, 297, -235, 17],
        [191, 361, -204, 21],
        [198, 413, -154, 20],
        [193, 462, -111, 17],
        [177, 506, -91, 12],
        [180, 538, -76, 6],
        [185, 549, -72, 0.13],
      ],
      3,
      0.37,
      0.34,
    );
    sweep(
      [
        [135, 367, -218, 0.1],
        [114, 402, -237, 9],
        [88, 454, -248, 15],
        [73, 510, -232, 20],
        [63, 544, -206, 22],
        [45, 573, -182, 17],
        [30, 598, -155, 12],
        [35, 618, -149, 6],
        [50, 627, -140, 0.1],
      ],
      3,
      0.44,
      0.38,
    );
  }
  // Pulled-back twist woven in three passes below each wing on sheet 03.
  for (const side of [-1, 1]) {
    for (let layer = 0; layer < 3; layer++) {
      const strand = [];
      for (let k = 0; k <= 32; k++) {
        const t = k / 32,
          b = 1.44 * t + 0.12,
          weave = fade(0, 0.18, t) * (1 - fade(0.78, 1, t));
        const h = 2.094 * layer + 5.1 * t * PI,
          radius = 1 + 0.053 * weave * cos(h);
        strand.push([
          side * (111 * radius * cos(b) + 5),
          -17 + 56 * t + 10 * weave * sin(h),
          -((153 + 6 * t - 24 * fade(0.72, 0.98, t)) * radius) * sin(b) - 16,
          1.5 + 5.4 * weave,
        ]);
      }
      lock(
        Crown,
        strand,
        layer === 0 ? 3 : 0,
        [side * 0.73, 0.05, -0.82],
        "static",
        0.57,
        0.11,
        0.62,
      );
    }
  }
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

// A separate skinned headpiece. The star face inclines out from the
// temple. The two independent drops share the original side's sway bone.
export function ornaments(g) {
  const p = g.json.meshes.find((m) => m.name === "Aster_Wings").primitives[0];
  const joints = g.json.skins[0].joints.map((i) => g.json.nodes[i].name);
  const { pos, uv, j, w, idx } = mesh();
  for (const s of [-1, 1]) {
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
    function plume(points, tile = 4, roll = 0) {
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
          const d = 0.32 * sin(a) * (0.53 + 0.47 * h);
          ring.push(
            pt(
              V(x, y, z)
                .addScaledVector(across, r * cos(a))
                .addScaledVector(depth, r * d),
              tile,
              0.5 + 0.498 * cos(a),
              t,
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
    plume(
      [
        [90, -58, 35, 6],
        [98, -83, 20, 11],
        [103, -112, 5, 12],
        [111, -134, -9, 6],
        [112, -150, -14, 0.1],
      ],
      4,
      -0.39,
    );
    plume(
      [
        [90, -53, 36, 7],
        [106, -74, 22, 12],
        [124, -97, -5, 14],
        [141, -120, -27, 9],
        [148, -143, -43, 0.13],
      ],
      25,
      -0.31,
    );
    plume(
      [
        [93, -53, 37, 5],
        [110, -60, 21, 10],
        [128, -68, -8, 12],
        [145, -83, -40, 8],
        [152, -93, -61, 0.12],
      ],
      4,
      -0.38,
    );
    plume(
      [
        [95, -53, 37, 6],
        [112, -50, 15, 10],
        [130, -47, -15, 9],
        [140, -48, -40, 5],
        [145, -52, -63, 0.18],
      ],
      24,
      -0.09,
    );
    plume(
      [
        [94, -53, 36, 3],
        [109, -43, 15, 8],
        [118, -34, -8, 7],
        [124, -30, -23, 4],
        [129, -27, -40, 0.13],
      ],
      24,
      0.17,
    );
    plume(
      [
        [104, -45, 35, 1],
        [102, -49, 34, 3],
        [97, -52, 31, 4],
        [94, -55, 28, 2],
      ],
      6,
    );
    plume(
      [
        [116, -45, 7, 1],
        [112, -47, 13, 2],
        [104, -50, 18, 2],
        [94, -55, 31, 1],
      ],
      6,
    );
    plume(
      [
        [90, -57, 47, 1],
        [98, -67, 45, 3],
        [106, -77, 40, 2],
        [111, -86, 34, 0.1],
      ],
      6,
      0.06,
    );
    // A thin gold outer return follows the loose loop at each temple.
    plume(
      [
        [103, -18, 22, 0.15],
        [125, 7, 21, 1.45],
        [148, 34, 20, 1.84],
        [153, 60, 18, 2.42],
        [145, 78, 21, 3.12],
        [135, 82, 21, 0.15],
      ],
      6,
      0.15,
    );
    // Side-local coordinates. The vertical tips sweep very slightly
    // outward towards the lower point. Keep the bezel and stone on the
    // same continuously curving surface, including at oblique angles.
    const at = (x, y, d) => {
      const ease = 1 - 0.93 * fade(17, 48, Math.abs(y));
      const rim = d * ease + 2 * (1 - ease);
      // Extend the inside prong over the asymmetric bang rather than
      // intersecting it. The top of the bezel still sits on the crown.
      const lift = 6 + 14 * fade(3, 25, -x) + 5 * fade(8, 38, y);
      return V(
        93 + 0.648 * x + 0.76 * rim + 0.068 * y,
        -56 + y,
        48 - 0.762 * x + 0.648 * rim - 0.028 * y + lift,
      );
    };
    const arc = [
      [0, -49],
      [1.5, -39],
      [4, -27],
      [7, -18],
      [10, -12],
      [15, -8],
      [23, -4],
      [39, 0],
    ];
    const edge = [];
    for (let quadrant = 0; quadrant < 4; quadrant++) {
      for (let i = 0; i < arc.length - 1; i++) {
        const [x, y] = arc[quadrant % 2 ? arc.length - 1 - i : i];
        edge.push([
          quadrant >= 2 ? -x : x,
          quadrant === 1 || quadrant === 2 ? -y : y,
        ]);
      }
    }
    const frame = (t0, d0, t1, d1, tile, u0, u1) => {
      const ring = (t, d, u) =>
        edge.map(([x, y]) => pt(at(x * t, y * t, d), tile, u, 0.5 - y * 0.009));
      const a = ring(t0, d0, u0),
        b = ring(t1, d1, u1);
      for (let i = 0; i < a.length; i++) {
        const l = (i + 1) % a.length;
        quad(a[i], b[i], b[l], a[l]);
      }
    };
    const anchor = pt(at(0, 0, -17), 23, 0.31);
    const backing = edge.map(([x, y]) => pt(at(x, y, -5), 23, 0.96));
    for (let i = 0; i < backing.length; i++)
      tri(backing[i], backing[(i + 1) % backing.length], anchor);
    frame(1, -5, 1, 0.6, 23, 0.7, 0.94);
    frame(1, 0.6, 0.962, 1.6, 22, 0.67, 0.67);
    frame(0.962, 1.6, 0.786, 5.8, 6, 0.75, 0.32);
    frame(0.786, 5.8, 0.684, 4.0, 6, 0.58, 0.94);
    frame(0.684, 4, 0.636, 4.1, 22, 0.6, 0.6);
    for (let i = 0; i < edge.length; i++) {
      const v = ([x, y]) =>
        pt(at(x * 0.636, y * 0.636, 4.1), 7, 0.5 + x * 0.008, 0.5 - y * 0.005);
      const quadrant = Math.floor(i / 7);
      const mid = pt(
        at(0, 0, 14),
        7,
        [0.55, 0.64, 0.34, 0.45][quadrant],
        [0.55, 0.17, 0.61, 0.27][quadrant],
      );
      tri(v(edge[i]), mid, v(edge[(i + 1) % edge.length]));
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
            f = r * (1 + flutes * sin(8 * a));
          ring.push(
            pt(
              V(x + f * cos(a), y + h, z + f * sin(a)),
              tile,
              0.5 + 0.48 * cos(a + 2.75),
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
    for (const q of [0, 1]) {
      const x = q ? 115 : 105,
        y = q ? 15 : 39,
        z = q ? 3 : 23;
      const h = q ? 39 : 57,
        r = q ? 3.4 : 5.6;
      lathe(x, -46, z, 23, [
        [0, 0.77],
        [y + 46, 0.77],
      ]);
      for (let a = -35; a < y - 2; a += 7) {
        const size = q ? 1.66 : 2.04;
        lathe(x, a, z, 6, [
          [-3, 0.61],
          [-1, size],
          [1, size],
          [3, 0.61],
        ]);
      }
      lathe(
        x,
        y,
        z,
        15,
        [
          [0, r * 0.44, 1],
          [6, r * 0.65, 0.84],
          [h * 0.8, r * 0.93, 0.34],
          [h, r, 0.15],
          [h + 0.3, 0.2, 0.03],
        ],
        0.075,
      );
      lathe(x, y, z, 6, [
        [-4, 0.8],
        [-1, r * 0.74],
        [3, r * 0.77],
        [4, r * 0.56],
        [6, r * 0.83],
        [8, r * 0.77],
      ]);
    }
  }
  p.attributes.POSITION = g.add(new Float32Array(pos));
  p.attributes.TEXCOORD_0 = g.add(new Float32Array(uv), "VEC2");
  p.attributes.JOINTS_0 = g.add(new Uint16Array(j), "VEC4");
  p.attributes.WEIGHTS_0 = g.add(new Float32Array(w), "VEC4");
  p.indices = g.add(new Uint16Array(idx), "SCALAR");
  g.normals(p);
}
