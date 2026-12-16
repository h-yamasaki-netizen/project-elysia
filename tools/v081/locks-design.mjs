// Reconstruct the editable starting cage. Run only if you wish to replace
// v081/locks.json (the source of truth for tessellation and Blender edits).
// All sculpt dimensions below are millimetres, +Z towards the viewer.
import { readFileSync, writeFileSync } from "node:fs";
const { sin, cos, PI, max, min, abs, sign } = Math;
const old = JSON.parse(
  readFileSync("assets/characters/v080/svg/locks.json", "utf8"),
).curves;
const curves = [];
const mm = (n) => +(n * 0.001).toFixed(7);
const smooth = (a, b, t) => {
  t = max(0, min(1, (t - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const parts = [
  "",
  "parting & roots",
  "central forelock",
  "swept fringe",
  "temple",
  "cheek",
  "ear",
  "long sidelock",
  "woven plait",
  "mantle lining",
  "mantle mid layer",
  "mantle outer layer",
  "fines",
  "turning tips",
  "jewellery (separate Aster rig)",
];
function add(
  name,
  part,
  group,
  points,
  tile = 0,
  front = [0, 0, 1],
  opts = {},
) {
  const c = {
    name,
    part,
    group,
    mode: "static",
    tile,
    front,
    profile: 1.04,
    tip: 1.08,
    curl: 0,
    roll: 0,
    highlight: 0.5,
    thickness: 0.29,
    ...opts,
  };
  c.points = points.map(([x, y, z, r = 0.22]) =>
    [x, y, z, max(0.12, r)].map(mm),
  );
  curves.push(c);
}
// Paired contour guides. Each station is left and right xy from the
// calibrated 770px master crop, with two independent profile depths.
// The ridge follows a centre spline through the midpoints of these pairs.
function vane(name, part, rows, tile, thickness, ridge, highlight) {
  for (let i = 0; i < 2; i++) {
    const pts = rows.map((a) => [
      (a[3 * i] - 385) * 0.565,
      1659.2168 + (385 - a[3 * i + 1]) * 0.565,
      a[3 * i + 2],
    ]);
    add(name + (i ? ".B" : ".A"), part, "Fringe", pts, tile, [0, 0, 1], {
      rail: i ? "b" : "a",
      thickness,
      ridge,
      highlight,
      profile: 1.23,
      tip: 1,
    });
  }
}
vane(
  "Forelock",
  2,
  [
    [359, 121, 72, 365, 119, 73],
    [346, 151, 89, 384, 144, 89],
    [335, 190, 102, 406, 185, 103],
    [331, 230, 109, 417, 229, 110],
    [333, 266, 111, 417, 267, 111],
    [342, 300, 110, 414, 302, 108],
    [361, 331, 108, 410, 330, 105],
    [387, 356, 105, 414, 353, 104],
    [415, 375, 101, 425, 373, 99],
    [432, 380, 96.5, 433, 380, 96],
  ],
  0,
  0.285,
  -0.18,
  0.51,
);
vane(
  "Underpart",
  2,
  [
    [343, 137, 72, 373, 122, 68],
    [360, 178, 95, 412, 163, 87],
    [372, 223, 103, 430, 217, 96],
    [389, 285, 98, 430, 271, 98],
    [391, 324, 98, 416, 325, 97],
    [385, 359, 96, 394, 358, 96],
    [371, 374, 95, 372, 374, 95],
  ],
  3,
  0.26,
  0.1,
  0.57,
);
vane(
  "Sweep.R",
  3,
  [
    [347, 115, 54, 359, 122, 69],
    [315, 131, 74, 346, 153, 87],
    [286, 169, 87, 336, 192, 98],
    [265, 217, 87, 327, 246, 99],
    [242, 275, 80, 306, 286, 97],
    [221, 321, 65, 276, 327, 88],
    [198, 349, 51, 242, 352, 72],
    [183, 358, 43, 207, 363, 53],
    [174, 361, 37.7, 175, 361.5, 38],
  ],
  0,
  0.25,
  0.13,
  0.51,
);
vane(
  "Sweep.high.R",
  3,
  [
    [344, 105, 58, 358, 124, 71],
    [313, 115, 76, 332, 146, 89],
    [283, 140, 82, 310, 183, 98],
    [250, 193, 81, 293, 228, 97],
    [232, 244, 76, 269, 267, 91],
    [205, 293, 66, 231, 308, 79],
    [181, 315, 59, 199, 322, 66],
    [168, 323, 51.5, 169, 323.6, 52],
  ],
  0,
  0.34,
  0.23,
  0.47,
);
vane(
  "Sweep.L",
  3,
  [
    [362, 121, 66, 377, 111, 55],
    [376, 168, 87, 416, 130, 75],
    [406, 220, 99, 457, 166, 81],
    [429, 259, 102, 491, 215, 79],
    [455, 292, 98, 519, 269, 74],
    [481, 317, 90, 545, 301, 68],
    [514, 335, 78, 576, 323, 55],
    [549, 341, 65, 593, 327, 48],
    [580, 336, 54, 598, 328, 46],
    [604, 327, 43.5, 605, 326.5, 43],
  ],
  0,
  0.24,
  -0.15,
  0.57,
);
vane(
  "Sweep.high.L",
  3,
  [
    [362, 122, 71, 371, 113, 69],
    [370, 160, 99, 408, 129, 87],
    [388, 202, 109, 443, 155, 93],
    [414, 237, 110, 480, 198, 89],
    [448, 261, 103, 507, 244, 81],
    [490, 278, 91, 532, 279, 76],
    [540, 296, 75, 556, 296, 69],
    [567, 298, 65, 568, 297.4, 64.6],
  ],
  0,
  0.27,
  0.08,
  0.43,
);
// Shadow petals emerge beneath the roots, framing the fork. The hooked
// upper petals then wrap over the fork towards the upper temples.
vane(
  "Shade.L",
  1,
  [
    [364, 122, 70, 368, 109, 68],
    [394, 121, 76, 388, 94, 66],
    [425, 132, 78, 411, 96, 65],
    [451, 147, 70, 432, 116, 72],
    [469, 165, 65, 470, 164, 65],
  ],
  1,
  0.27,
  0.08,
  0.35,
);
vane(
  "Shade.R",
  1,
  [
    [351, 101, 65, 364, 121, 70],
    [322, 109, 68, 342, 126, 76],
    [299, 128, 77, 318, 138, 77],
    [276, 158, 74, 277, 158, 74],
  ],
  1,
  0.25,
  0.18,
  0.36,
);
// finer silhouette threads and the light-catching fine curl in front of 07
add(
  "Forelock.silk",
  2,
  "Fringe",
  [
    [-12, 1810, 73, 1.2],
    [-14, 1795, 95, 2],
    [-11, 1778, 108, 2.4],
    [-4, 1759, 117, 2.25],
    [6, 1744, 121, 1.88],
    [18, 1732, 118, 1.3],
    [32, 1722.5, 109, 0.77],
    [46, 1719, 102, 0.13],
  ],
  2,
  [0, 0, 1],
  { thickness: 0.43, roll: 0.12 },
);
add(
  "Forelock.side",
  2,
  "Fringe",
  [
    [-21, 1783, 92, 0.25],
    [-26, 1749, 108, 3.6],
    [-24, 1718, 111, 3.4],
    [-19, 1698, 110, 1.9],
    [-10, 1680, 107, 1],
    [1.5, 1669, 103, 0.13],
  ],
  3,
  [0, 0, 1],
  { thickness: 0.26, roll: 0.03 },
);
add(
  "Brow.tip.R",
  3,
  "Fringe",
  [
    [-43, 1757, 97, 1],
    [-47, 1733, 102, 2.5],
    [-53, 1710, 99, 2.7],
    [-61, 1696, 95, 2.3],
    [-70, 1683, 88, 0.7],
    [-75, 1678, 83, 0.15],
  ],
  3,
  [0, 0, 1],
  { profile: 0.97, thickness: 0.27, roll: -0.34 },
);
add(
  "Brow.tip.L",
  3,
  "Fringe",
  [
    [18, 1763, 96, 1],
    [23, 1745, 101, 2],
    [30, 1725, 106, 2.6],
    [43, 1703, 104, 2.1],
    [56, 1691, 97, 1.3],
    [68, 1683, 89, 0.14],
  ],
  3,
  [0, 0, 1],
  { profile: 1, roll: 0.27 },
);
add(
  "Crest",
  1,
  "Fringe",
  [
    [-12, 1808, 69, 0.9],
    [-11, 1819, 66, 4.7],
    [-7, 1830, 59, 6.8],
    [1, 1837, 41, 7.3],
    [12, 1836, 23, 6.2],
    [25, 1829, 7, 6.1],
    [37, 1820, 5, 2.6],
    [46, 1806, 3, 0.18],
  ],
  0,
  [0.2, 0.75, 1],
  { profile: 1.14, thickness: 0.42, roll: 0.29, highlight: 0.34 },
);
add(
  "Crest.light",
  12,
  "Fringe",
  [
    [-12, 1809, 71, 0.18],
    [-9, 1825, 65, 1.4],
    [0, 1836, 43, 1.8],
    [11, 1837, 26, 1.3],
    [24, 1831, 18, 0.7],
    [38, 1820, 14, 0.14],
  ],
  2,
  [0, 0.7, 1],
  { thickness: 0.4, roll: 0.18 },
);
add(
  "Crest.L",
  1,
  "Fringe",
  [
    [-12, 1808, 69, 1],
    [-6, 1819, 70, 6],
    [3, 1825, 67, 7.6],
    [17, 1824, 65, 9.8],
    [33, 1818, 61, 12],
    [53, 1803, 58, 11.4],
    [71, 1778, 48, 9],
    [88, 1744, 38, 4],
    [93, 1720, 30, 0.14],
  ],
  0,
  [0.37, 0.71, 1],
  { thickness: 0.35, roll: 0.15, highlight: 0.45 },
);
add(
  "Crest.R",
  1,
  "Fringe",
  [
    [-12, 1809, 69, 0.8],
    [-17, 1818, 69, 4.5],
    [-27, 1821, 67, 6.1],
    [-40, 1815, 63, 9.4],
    [-57, 1802, 59, 11.3],
    [-73, 1781, 52, 10.1],
    [-85, 1752, 39, 8.4],
    [-95, 1720, 24, 0.14],
  ],
  0,
  [-0.4, 0.62, 1],
  { thickness: 0.38, roll: 0.12, highlight: 0.57 },
);
// S-shaped parting. Independent 3D roots trace front -> shoulders ->
// behind the ear, so the plan view has arcs rather than a radial pole.
for (const s of [-1, 1]) {
  const suffix = s < 0 ? ".R" : ".L",
    rise = s < 0 ? -1 : 1,
    base = -6 + s * 0.75;
  const root = (name, p, tile, front, opts) =>
    add(
      name + suffix,
      1,
      "Crown",
      p.map(([x, y, z, r], j) => [
        s * (j === 0 ? 0 : x) +
          base * max(0, 1 - j / 4) +
          (j === 0 ? -z * 0.064 : 0),
        y +
          rise * 0.76 * sin(j + 1) -
          (j === 0 ? 3 : 0) +
          (j === 1 ? (s === 1 ? 0.3 : 2.1) : 0) -
          smooth(28, 84, x) * (s === 1 ? 1.8 : 5.1) * smooth(1700, 1760, y),
        z + s * 1.1 * cos(j),
        j === 0 ? 10 : r,
      ]),
      tile,
      [front[0] * s, ...front.slice(1)],
      opts,
    );
  root(
    "Part.outer",
    [
      [0, 1823, 43, 2.4],
      [19, 1829, 47, 11],
      [39, 1821, 46, 17],
      [60, 1803, 42, 18],
      [78, 1779, 34, 21],
      [90, 1748, 25, 18],
      [95, 1719, 1, 14],
      [100, 1701, -25, 6],
      [105, 1696, -57, 0.2],
    ],
    0,
    [0.64, 0.82, 0.71],
    { thickness: 0.28, roll: 0.21 * s, highlight: 0.48 },
  );
  root(
    "Part.ridge",
    [
      [0, 1827, 20, 1.8],
      [19, 1831, 24, 13],
      [42, 1823, 19, 19],
      [65, 1804, 12, 23],
      [80, 1780, 3, 24],
      [96, 1750, -6, 20],
      [100, 1724, -29, 12],
      [101, 1711, -55, 9],
      [92, 1710, -77, 0.17],
    ],
    0,
    [0.57, 0.82, 0.28],
    { thickness: 0.31, roll: 0.38 * s, highlight: 0.61 },
  );
  root(
    "Part.vale",
    [
      [2, 1827, 1, 1],
      [23, 1830, -1, 15],
      [46, 1821, -7, 23],
      [66, 1805, -12, 24],
      [85, 1775, -19, 24],
      [97, 1739, -35, 24],
      [103, 1715, -53, 13],
      [94, 1706, -70, 10],
      [89, 1699, -84, 0.18],
    ],
    3,
    [0.66, 0.81, -0.32],
    { thickness: 0.27, roll: -0.11 * s, highlight: 0.54 },
  );
  root(
    "Part.return",
    [
      [3, 1825, -18, 1.3],
      [28, 1827, -24, 13],
      [45, 1817, -38, 19],
      [67, 1798, -45, 21],
      [83, 1775, -53, 20],
      [98, 1735, -59, 19],
      [103, 1711, -75, 11],
      [98, 1701, -88, 3],
      [93, 1694, -94, 0.2],
    ],
    0,
    [0.73, 0.62, -0.54],
    { thickness: 0.33, roll: -0.37 * s, highlight: 0.43 },
  );
  // Woven descending arc, not a free-standing ring: each knot follows
  // the mantle and goes under one strand before rising over the next.
  for (let strand = 0; strand < 3; strand++) {
    const pts = [];
    for (let k = 0; k <= 42; k++) {
      const t = k / 42,
        p = 0.14 + 1.27 * t,
        a = t * PI * (s < 0 ? 4.31 : 4.24) + (strand * 2 * PI) / 3;
      const r = 0.26 + 0.74 * smooth(0, 0.17, t) * (1 - smooth(0.82, 1, t));
      const protrude = 3.6 * r * sin(2 * a);
      pts.push([
        s * (110 + protrude) * cos(p) +
          s * (10.4 * smooth(0.05, 0.34, t) * (1 - smooth(0.5, 0.84, t))),
        1716 - 42 * t + 8.2 * r * cos(a) + 1.2 * s * sin(PI * t),
        -(158 + protrude) * sin(p) -
          18 * smooth(0.08, 0.46, t) * (1 - smooth(0.44, 0.84, t)) +
          8 * smooth(0.86, 1, t),
        0.18 +
          6.1 *
            smooth(0, 0.15, t) *
            (1 - smooth(0.85, 1, t)) *
            (1 + 0.06 * cos(a)),
      ]);
    }
    add(
      "Plait." + strand + suffix,
      8,
      "Crown",
      pts,
      strand === 0 ? 3 : 0,
      [s * 0.66, 0.05, -0.8],
      {
        profile: 1.05,
        thickness: 0.61,
        roll: 0.08 * s,
        highlight: 0.38 + strand * 0.09,
      },
    );
  }
}
// Reuse the accepted side wisps and long-lock silhouettes as starting
// curves. Refine each major arc, exposing the inflection and twist
// stations separately to the artist.
function midpoint(points, i) {
  const a = points[max(0, i - 1)],
    b = points[i],
    c = points[i + 1],
    d = points[min(points.length - 1, i + 2)];
  return b.map((x, j) => (x + c[j]) * 0.5625 - (a[j] + d[j]) * 0.0625);
}
for (const [i, c] of old.entries()) {
  if (i < 20 || (i >= 59 && i < 62) || (i >= 120 && i <= 127)) continue;
  const k = i >= 62 && i <= 100 ? i - 42 : i;
  const s = c.name.endsWith(".R") ? -1 : 1;
  const part =
    k === 23
      ? 4
      : k <= 22 || k === 28
        ? 5
        : k <= 27
          ? 6
          : [29, 30, 31, 35, 36, 38, 49, 101].includes(k)
            ? 9
            : [32, 33].includes(k)
              ? 7
              : [37, 41, 42, 47, 50, 52, 103, 109, 115].includes(k)
                ? 10
                : [39, 51, 57, 58, 106, 111, 112, 113, 117, 118, 119].includes(
                      k,
                    )
                  ? 13
                  : c.group === "Wisps" ||
                      k >= 128 ||
                      [107, 110, 116].includes(k)
                    ? 12
                    : 11;
  const phase = i * 2.3,
    large = part > 6 && part !== 12;
  let pts = c.points.map((p, j) => {
    let [x, y, z, r] = p.map((n) => n * 1000);
    const t = j / (c.points.length - 1);
    if (k === 26) {
      const [X, Y, Z, R] = [
        [85, 1750, 2, 0.2],
        [106, 1719, -7, 4],
        [122, 1693, -9, 3.2],
        [145, 1671, -10, 2.2],
        [161, 1652, -12, 1.9],
        [165, 1639, -16, 1.4],
        [163, 1630, -19, 0.95],
        [156, 1625, -20, 0.16],
      ][j];
      return [s * X, Y + s * 1.8 * t, Z, R];
    }
    if (k === 27) {
      const [X, Y, Z, R] = [
        [91, 1742, -4, 0.17],
        [105, 1715, -12, 1.35],
        [129, 1682, -11, 1.1],
        [151, 1662, -14, 0.77],
        [162, 1646, -17, 0.16],
      ][j];
      return [s * X, Y, Z, R];
    }
    if (k <= 34 || k >= 128) {
      if (k === 20 || k === 21) {
        const w = smooth(0.32, 1, t);
        x -= s * (k === 20 ? 2 : 1.4) * w;
        y -= 3.1 * w;
        z += 3 * w;
        r *= 1.05 + 0.06 * sin(t * 4 + phase);
      }
      if (k === 25) {
        r *= 0.8;
        y += 0.5 * t;
        z += t * 13;
        x += s * 3 * t;
      }
      if (k === 32 || k === 33 || k === 34 || k >= 128) {
        // Move the curled drops off the jaw and let them flow towards the clavicle.
        const f = smooth(1700, 1580, y) * (1 - smooth(1494, 1380, y));
        x += s * f * (k === 34 ? 6 : 4.2) + 3 * t * sin(5 * t + phase);
        if (k === 32) r *= 1.08 + 0.08 * cos(9 * t);
        if (k === 33 || k === 34 || k >= 128) {
          r *= 0.69;
          z -= 2.2 * (1 - t);
          if (k >= 128) z += 5.4 * smooth(0.55, 0.95, t);
        }
        z += 2.25 * f;
        y += 2.5 * t * s;
      }
    } else {
      // Pull the origin of the back layers below the swept part. Leave the
      // nape volume and tip curls independent from skull and root height.
      const h = smooth(1585, 1700, y);
      const rounding = smooth(1740, 1810, y);
      y -=
        rounding * (3 + smooth(-20, -86, z) * 6 + smooth(34, 80, abs(x)) * 5);
      y -= (5.1 + 12 * smooth(25, 85, abs(x))) * smooth(1730, 1828, y);
      const side = smooth(64, 105, abs(x));
      z +=
        h * smooth(-38, -142, z) * (8 + 6 * smooth(1670, 1740, y) + 6 * side);
      if ([109, 115, 102, 103, 108, 114, 110, 116].includes(k)) {
        z += smooth(1610, 1670, y) * (1 - smooth(1704, 1750, y)) * 5.4;
      }
      if (k === 110 || k === 116 || k === 108 || k === 114) {
        z += 4 * smooth(1640, 1680, y) * (1 - smooth(1725, 1760, y));
      }
      if (k === 104 || k === 102 || k === 103) {
        if (j === 1) z += 10;
        if (j === 2) y += 9;
      }
      if (k === 104) {
        z += 1.7 * h;
        x += 3 * h;
      }
      if (
        k === 39 ||
        k === 40 ||
        k === 41 ||
        k === 43 ||
        k === 44 ||
        k === 42
      ) {
        x -= s * 4.6 * sin(PI * t);
        if (k === 41) {
          r *= 1.06;
          z += 5;
        }
        if (k === 42) {
          x += s * 11 * smooth(0.23, 0.52, t);
          r *= 1.13;
          z += 4;
        }
        if (k === 43 || k === 40) r *= 0.65;
        if (k === 44) {
          r *= 1.26;
          y -= 9 * t;
        }
      }
      if (part === 9 && k !== 101) {
        r *= 0.9;
        x += s * 2 * sin(PI * t);
      }
      if (
        [
          47, 48, 49, 50, 51, 52, 53, 55, 56, 102, 103, 104, 105, 106, 107, 108,
          109, 110, 114, 115, 116,
        ].includes(k) ||
        part === 13
      ) {
        // Off-beat curls and displaced inflections break the regular
        // spacing of the long background ribbons.
        const w = smooth(1690, 1420, y);
        x += w * (7.1 * sin(8 * t + phase) + 6.1 * cos(3 * t + phase));
        z += w * (3.8 * cos(9 * t + phase) - 5 * sin(6 * t + phase));
        y += w * (6.1 * sin(phase) + s * 5 * cos(phase + 7 * t));
        r *= (k === 104 || k === 102 ? 1 : 0.95) + 0.09 * cos(phase + 7 * t);
      }
    }
    return [x, y, z, r];
  });
  if (
    large &&
    pts.length < 14 &&
    (pts[0][1] - pts.at(-1)[1] > 284 || k === 33)
  ) {
    let count = 14 - pts.length;
    while (count > 0) {
      let id = 0,
        maxd = 0;
      for (let j = 0; j < pts.length - 1; j++) {
        const d = Math.hypot(
          ...pts[j].slice(0, 3).map((x, k) => x - pts[j + 1][k]),
        );
        if (d > maxd) {
          id = j;
          maxd = d;
        }
      }
      pts.splice(id + 1, 0, midpoint(pts, id));
      count--;
    }
  }
  add(c.name, part, c.group, pts, c.tile, c.front, {
    mode: c.mode,
    profile: +(1.1 + 0.22 * cos(phase)).toFixed(3),
    thickness: +(
      c.thickness * (part === 9 ? 0.84 : 0.85 + 0.072 * cos(phase + 2))
    ).toFixed(3),
    roll: +(c.roll * (1 + 0.17 * cos(phase))).toFixed(3),
    tip: +(1.07 + 0.17 * sin(phase)).toFixed(3),
    curl: +((large ? 3.3 : 0.5) * sin(phase)).toFixed(3),
    highlight: +(0.53 + 0.18 * sin(phase)).toFixed(3),
  });
}
// A half-turn of undergrowth meets the braid inside each knot. It
// covers the back of the root patch between the two main S-curves.
for (const s of [-1, 1]) {
  add(
    "Slipstream." + (s < 0 ? "R" : "L"),
    10,
    "Mantle",
    [
      [2 * s, 1823, -14, 1.1],
      [7 * s, 1818, -42, 12],
      [13 * s, 1804, -71, 18.5],
      [22 * s, 1776, -101, 21],
      [29 * s, 1734, -128, 20],
      [32 * s, 1694, -135, 21],
      [32 * s, 1652, -142, 21],
      [36 * s, 1614, -157, 19],
      [44 * s, 1580, -165, 17],
      [54 * s, 1547, -178, 14],
      [59 * s, 1523, -185, 11],
      [60 * s, 1503, -196, 8],
      [58 * s, 1484, -205, 4],
      [50 * s, 1461, -209, 0.14],
    ],
    0,
    [0.25 * s, 0, -1],
    { mode: "locks", thickness: 0.27, roll: -0.27 * s, highlight: 0.54 },
  );
}
const source = {
  units: "m",
  space:
    "GLB bind pose, before posterior depth adjustment; fourth ordinate = half width",
  parts,
  curves,
};
writeFileSync(
  "assets/characters/v081/locks.json",
  JSON.stringify(source, null, 2) + "\n",
);
