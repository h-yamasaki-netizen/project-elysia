// Serena 073 — the suit, woven motifs and metalwork from sheets 05 & 06.
// GLTF V is top-down. Local V in the cut patterns runs from the seam to the hem.
import { PNG } from "pngjs";
const { PI, abs, sin, cos, floor, max, min, exp } = Math;
const sat = (x) => max(0, min(1, x));
const mix = (a, b, k) => a + (b - a) * k;
const bell = (a, w) => exp(-(a * a) / (w * w));
const smooth = (a, b, v) => {
  const t = sat((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const strip = (v, w, aa) => 1 - smooth(w - aa, w + aa, abs(v));
const rgb = (a, b, t) => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
];

/**
 * In the source GLB, a single triangle could interpolate between two distant
 * cells. Reunite the seams on the same topology and retain all skin weights.
 * B also refits the small textile ornaments on the torso and leg panels.
 */
function recut(g, B) {
  let torso;
  const braids = [],
    hosiery = [],
    stitches = [];
  for (const m of g.json.meshes) {
    if (!["Anatomy", "Taffeta", "Corset", "Filigree"].includes(m.name))
      continue;
    for (const p of m.primitives) {
      const uv = g.data(p.attributes.TEXCOORD_0),
        idx = g.data(p.indices),
        pos = g.data(p.attributes.POSITION);
      const id = Int32Array.from({ length: pos.length / 3 }, (_, i) => i);
      function root(i) {
        while (id[i] !== i) {
          id[i] = id[id[i]];
          i = id[i];
        }
        return i;
      }
      for (let i = 0; i < idx.length; i += 3) {
        const a = root(idx[i]);
        id[root(idx[i + 1])] = a;
        id[root(idx[i + 2])] = a;
      }
      const pieces = new Map();
      for (let i = 0; i < id.length; i++) {
        const k = root(i),
          j = 3 * i;
        if (!pieces.has(k))
          pieces.set(k, {
            ids: [],
            tiles: new Set(),
            lo: Infinity,
            hi: -Infinity,
          });
        const q = pieces.get(k);
        q.ids.push(i);
        q.tiles.add(floor(uv[i * 2] * 8) + 8 * floor((1 - uv[2 * i + 1]) * 4));
        q.lo = min(q.lo, pos[j + 1]);
        q.hi = max(q.hi, pos[j + 1]);
      }
      for (const { ids, tiles, lo, hi } of pieces.values()) {
        const has = (t) => tiles.has(t);
        let target,
          neck = false;
        if (has(11)) hosiery.push({ p, ids, x: pos[3 * ids[0]] });
        if (
          has(6) &&
          lo > 0.699 &&
          lo < 0.732 &&
          hi > 0.898 &&
          hi < 0.978 &&
          ids.length >= 10
        ) {
          stitches.push({
            ids,
            p,
            hi,
            x: pos[3 * ids[0]],
            z: max(...ids.map((i) => pos[3 * i + 2])),
          });
        }
        if (
          has(6) &&
          ids.length >= 8 &&
          lo > 1.218 &&
          hi < 1.445 &&
          hi - lo > 0.026 &&
          hi - lo < 0.033 &&
          ids.every((i) => abs(pos[3 * i]) < 0.016 && pos[3 * i + 2] > 0.06)
        )
          braids.push({ p, ids, lo, hi });
        if (has(9) && has(13))
          target = 13; // train with continuous ivory border
        else if (has(13))
          target = 5; // separate over-skirt
        else if (has(8) && has(10)) {
          target = 8;
          neck = true;
          torso = { ids, p };
        } else if (has(8) && lo > 1.45)
          target = 31; // collar
        else if (has(9) && lo > 1.28 && lo < 1.34 && hi > 1.47)
          target = 21; // lapel
        else if (has(12) && has(29))
          target = 29; // sleeve
        else if (has(12) && hi < 0.34 && hi > 0.26)
          target = 20; // boot shafts
        else if (has(26) && has(6))
          target = 26; // soles
        else if (tiles.size !== 1)
          throw Error("Unknown combination " + [...tiles]);
        else continue;
        for (const i of ids) {
          const j = 2 * i;
          const u = (uv[j] * 8) % 1;
          const v = neck
            ? 0.021 + (0.958 * (hi - pos[3 * i + 1])) / (hi - lo)
            : ((1 - uv[j + 1]) * 4) % 1;
          uv[j] = ((target % 8) + u) / 8;
          uv[j + 1] = 1 - (floor(target / 8) + v) / 4;
        }
      }
    }
  }
  if (B) {
    if (braids.length !== 12)
      throw Error("Check bodice lacing: " + braids.length);
    lace(g, torso, braids);
    if (stitches.length !== 6) throw Error("Check stockings");
    stockings(g, hosiery, stitches);
    refresh(g, [...braids, ...stitches]);
  }
}
// Reuse the original bias strips and their rig. The two paths across each
// station form the outer edges of the quatrefoil from sheet 06. Project
// onto the triangulated bodice so that the filigree sits on the garment.
function projectToCloth(g, torso) {
  const { p, ids } = torso,
    P = g.data(p.attributes.POSITION),
    idx = g.data(p.indices),
    member = new Set(ids);
  const faces = [];
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3,
      b = idx[i + 1] * 3,
      c = idx[i + 2] * 3;
    if (!member.has(idx[i]) || max(P[a + 2], P[b + 2], P[c + 2]) < 0.02)
      continue;
    const vx = P[b] - P[a],
      vy = P[b + 1] - P[a + 1],
      wx = P[c] - P[a],
      wy = P[c + 1] - P[a + 1];
    const k = vx * wy - vy * wx;
    if (abs(k) < 1e-11) continue;
    faces.push([
      P[a],
      P[a + 1],
      P[a + 2],
      wy / k,
      -wx / k,
      -vy / k,
      vx / k,
      P[b + 2] - P[a + 2],
      P[c + 2] - P[a + 2],
    ]);
  }
  return function (x, y) {
    let z = 0;
    for (const f of faces) {
      const X = x - f[0],
        Y = y - f[1],
        a = X * f[3] + Y * f[4],
        b = X * f[5] + Y * f[6];
      if (a >= -0.0001 && b >= -0.0001 && a + b <= 1.0001)
        z = max(z, f[2] + a * f[7] + b * f[8]);
    }
    if (!z) throw Error("Lost contact with the garment");
    return z;
  };
}
function lace(g, torso, braids) {
  const lift = projectToCloth(g, torso);
  for (const { ids, p, lo, hi } of braids) {
    const P = g.data(p.attributes.POSITION),
      uv = g.data(p.attributes.TEXCOORD_0);
    const side = Math.sign(P[3 * ids[0]]);
    const master = ids.length > 30;
    const n = master ? 7 : 2;
    for (let row = 0; row < ids.length; row += n) {
      const v = sat(((((1 - uv[ids[row] * 2 + 1]) * 4) % 1) - 0.021) / 0.958);
      const station = Math.min(
        5,
        Math.round((1.422 - (lo + hi) * 0.5) / 0.0365),
      );
      const laces = [1.438, 1.402, 1.372, 1.336, 1.3, 1.258, 1.221];
      const widths = [0.0015, 0.005, 0.001, 0.017, 0.002, 0.0009, 0.0006];
      const y = mix(laces[station], laces[station + 1], v);
      const x = side * mix(widths[station], widths[station + 1], v);
      const z = lift(x, y) + 0.003;
      for (let col = 0; col < n; col++) {
        const j = ids[row + col],
          a = (2 * PI * col) / (n - 1);
        const u = master ? -cos(a) : col * 2 - 1;
        P[3 * j] = x + u * (station < 4 ? 0.00115 : 0.00083);
        P[3 * j + 1] = y;
        P[3 * j + 2] = z + (master ? 0.00075 * sin(a) : 0);
      }
    }
  }
}

// Match the fine tapered embroidery drawn on the stockings. The two
// lower branches converge in a single point instead of ending abruptly.
function stockings(g, hosiery, stitches) {
  const surfaces = hosiery.map((q) => ({
    s: Math.sign(q.x),
    front: projectToCloth(g, q),
  }));
  for (const { ids, p, hi, x, z } of stitches) {
    const P = g.data(p.attributes.POSITION),
      uv = g.data(p.attributes.TEXCOORD_0);
    const s = Math.sign(x),
      lift = surfaces.find((q) => q.s === s).front;
    const master = ids.length > 30,
      n = master ? 7 : 2;
    const station = hi > 0.95 ? 0 : z > 0.077 ? 1 : 2;
    const X = [
      [0.097, 0.102, 0.102, 0.108, 0.105, 0.092, 0.077, 0.064],
      [0.135, 0.123, 0.106, 0.1, 0.09, 0.08, 0.071, 0.064],
      [0.135, 0.131, 0.113, 0.085, 0.064],
    ][station];
    const Y = [
      [0.973, 0.927, 0.895, 0.865, 0.833, 0.795, 0.762, 0.735],
      [0.914, 0.895, 0.865, 0.85, 0.812, 0.786, 0.762, 0.735],
      [0.914, 0.865, 0.812, 0.77, 0.735],
    ][station];
    const point = (a, t) => {
      const v = sat(t) * (a.length - 1),
        j = min(floor(v), a.length - 2);
      return mix(a[j], a[j + 1], v - j);
    };
    for (let row = 0; row < ids.length; row += n) {
      const v = sat(((((1 - uv[ids[row] * 2 + 1]) * 4) % 1) - 0.021) / 0.958);
      const w = 0.00125 * (1 - 0.94 * smooth(0.5, 1, v));
      const px = point(X, v),
        py = point(Y, v);
      const a = Math.atan2(
        point(X, v + 0.01) - point(X, v - 0.01),
        point(Y, v - 0.01) - point(Y, v + 0.01),
      );
      for (let col = 0; col < n; col++) {
        const j = ids[row + col],
          b = (2 * PI * col) / (n - 1);
        const u = master ? -cos(b) : col * 2 - 1;
        const sx = (px + u * w * cos(a)) * s,
          sy = py + u * w * sin(a);
        const sz = lift(sx, sy) + 0.0025 + (master ? w * 0.74 * sin(b) : 0);
        P[3 * j] = sx;
        P[3 * j + 1] = sy;
        P[3 * j + 2] = sz;
      }
    }
  }
}

// Update normals on the refitted strips only. The cut edges of all other
// pieces retain their original split normals.
function refresh(g, pieces) {
  const perPrim = new Map();
  for (const { p, ids } of pieces) {
    if (!perPrim.has(p)) perPrim.set(p, new Set());
    for (const i of ids) perPrim.get(p).add(i);
  }
  for (const [p, ids] of perPrim) {
    const P = g.data(p.attributes.POSITION),
      N = g.data(p.attributes.NORMAL),
      idx = g.data(p.indices);
    const accum = new Float64Array(N.length);
    for (let i = 0; i < idx.length; i += 3) {
      if (!ids.has(idx[i])) continue;
      const a = idx[i] * 3,
        b = idx[i + 1] * 3,
        c = idx[i + 2] * 3;
      const u = P[b] - P[a],
        v = P[b + 1] - P[a + 1],
        w = P[b + 2] - P[a + 2];
      const x = P[c] - P[a],
        y = P[c + 1] - P[a + 1],
        z = P[c + 2] - P[a + 2];
      for (const j of [a, b, c]) {
        accum[j] += v * z - w * y;
        accum[j + 1] += w * x - u * z;
        accum[j + 2] += u * y - v * x;
      }
    }
    for (const id of ids) {
      const k = id * 3,
        d = Math.hypot(accum[k], accum[k + 1], accum[k + 2]);
      if (d < 1e-16) throw Error("Invalid trim normal");
      for (let n = 0; n < 3; n++) N[k + n] = accum[k + n] / d;
    }
  }
}

const gold = [226, 177, 119],
  pale = [255, 228, 173],
  rose = [171, 111, 83],
  milk = [253, 248, 242],
  ink = [46, 33, 65];
const star = (x, y) => {
  const dx = abs(x),
    dy = abs(y);
  return max(dx, dy) + 2.5 * min(dx, dy);
};
// Hand placed celestial motifs follow the actual train's UV knots.
const motifs = [
  [0.573, 0.56, 0.022, 0.03],
  [0.227, 0.855, 0.018, 0.019],
  [0.484, 0.913, 0.014, 0.017],
];
function dye(tile, u, v, aa, B) {
  const x = u - 0.5,
    dist = min(u, 1 - u),
    edge = abs(x) * 2;
  let c;
  const glaze = (color, a) => {
    c = rgb(c, color, sat(a));
  };
  const seam = (delta, w, color, opacity = 1) =>
    glaze(color, opacity * strip(delta, w, aa * 0.74));
  const four = (cx, cy, w, h, a = 1) => {
    const X = (u - cx) / w,
      Y = (v - cy) / h;
    if (abs(X) > 1.2 || abs(Y) > 1.2) return;
    const f = star(X, Y),
      alias = aa / min(w, h);
    glaze(rose, a * (1 - smooth(1 - alias, 1.15 + alias, f)));
    glaze(
      X * Y > 0 !== abs(X) > abs(Y) ? pale : gold,
      a * (1 - smooth(0.7 - alias, 0.88 + alias, f)),
    );
  };
  switch (tile) {
    case 4:
    case 24:
    case 25: {
      // Violet enamel toward the base, satin silver tips. A split vane and
      // feather grain in the direction of the sweep keep blades distinct.
      const fade = smooth(0.03, 0.97, v);
      c = rgb(
        [47, 35, 79],
        tile === 24
          ? [77, 63, 121]
          : tile === 4
            ? [95, 81, 158]
            : [128, 101, 180],
        fade,
      );
      const quill = x + 0.071 * sin(4.3 * v);
      glaze(
        [182, 160, 235],
        (0.11 * bell(quill + 0.18, 0.16) + 0.22 * bell(quill, 0.023)) *
          (1 - v * 0.7),
      );
      glaze([26, 16, 51], 0.32 * bell(quill - 0.15, 0.14) + 0.43 * edge ** 4);
      if (B)
        glaze(
          [162, 151, 228],
          0.07 *
            bell(quill + 0.04, 0.19) *
            (0.5 + 0.5 * cos(80 * v - 31 * abs(x))),
        );
      seam(dist, 0.02, [43, 28, 62], 0.87);
      break;
    }
    case 6:
    case 23:
    case 27: {
      c =
        tile === 27
          ? [246, 202, 141]
          : tile === 23
            ? [169, 108, 86]
            : [223, 165, 101];
      const t = 0.33 + 0.034 * cos(8 * v);
      glaze(
        pale,
        0.88 * bell(u - t, 0.17) +
          0.44 * bell(u - 0.71, 0.1) +
          0.24 * bell(v - 0.34, 0.28),
      );
      glaze(
        [255, 251, 211],
        0.88 * bell(u - t + 0.05, 0.047) + 0.34 * bell(v - 0.72, 0.05),
      );
      glaze([115, 65, 56], 0.58 * edge ** 3 + 0.21 * bell(u - 0.57, 0.07));
      seam(dist, 0.022, [86, 56, 56], 0.71);
      break;
    }
    case 7: {
      // Carved aquamarine. Local axes are the diagonals of the four-point gem.
      const y = v - 0.5,
        l = abs(x) + abs(y),
        f = x * y > 0 !== abs(x) > abs(y);
      c = rgb([16, 74, 142], [58, 231, 238], smooth(0.12, 0.73, v));
      glaze(f ? [192, 255, 255] : [22, 95, 194], f ? 0.36 : 0.19);
      glaze(
        [199, 255, 255],
        0.79 * bell(l, 0.105) + 0.3 * bell(x + 0.22 * y, 0.023),
      );
      glaze([7, 77, 120], 0.74 * smooth(0.32, 0.47, l));
      seam(abs(x) - abs(y), 0.005, [230, 255, 255], 0.34);
      glaze([255, 255, 248], bell(x + 0.086, 0.023) * bell(y + 0.073, 0.054));
      break;
    }
    case 8: {
      // One continuous torso island. The top edge of the high collar covers
      // the transition from warm skin to the bodice in every pose.
      c = rgb([35, 29, 61], [57, 49, 85], bell(v - 0.3, 0.17));
      glaze(
        [99, 86, 132],
        0.21 * bell(dist - 0.096, 0.056) * bell(v - 0.29, 0.064),
      );
      glaze(
        [24, 18, 44],
        0.53 * bell(dist, 0.02) * bell(v - 0.29, 0.08) +
          0.42 * bell(v - 0.515, 0.072),
      );
      const skin = rgb(
        [202, 132, 127],
        [253, 212, 194],
        smooth(0.039, 0.115, v),
      );
      glaze(skin, 1 - smooth(0.124, 0.132, v));
      break;
    }
    case 9:
    case 14:
    case 17:
    case 21: {
      c = rgb(milk, [179, 162, 199], tile === 14 ? 0.41 : 0.04);
      glaze(
        [150, 134, 173],
        0.37 * bell(v, 0.25) +
          0.21 * bell(v - 0.988, 0.038) +
          0.18 * bell(dist, 0.09),
      );
      glaze([255, 253, 249], 0.89 * bell(v - 0.47, 0.25));
      if (tile === 17) {
        // Embroidered ivory cape. The goldwork follows each shoulder arch.
        for (const t of [0, 0.5]) {
          const X = (u - t) * 2;
          if (X < 0 || X > 1) continue;
          const path = 0.67 + 0.105 * cos(2 * PI * X + 0.15);
          seam(v - path, 0.011, gold, 0.48);
          if (B) seam(v - path - 0.038, 0.004, rose, 0.37);
          for (const at of [0.165, 0.33, 0.5, 0.66, 0.835]) {
            const U = t + at * 0.5,
              Y = 0.67 + 0.105 * cos(2 * PI * at + 0.15);
            const d = u - U;
            if (abs(d) < 0.046) {
              four(U, Y - 0.04, 0.017, 0.127, 0.26);
              if (B)
                glaze(
                  gold,
                  0.28 *
                    bell(v - Y + 0.098 - 2.55 * abs(d), 0.018) *
                    bell(abs(d) - 0.023, 0.012),
                );
            }
          }
        }
        seam(v - 0.891, 0.009, gold, 0.9);
        seam(v - 0.946, 0.006, rose, 0.58);
        if (B) seam(v - 0.209 - 0.037 * cos(4 * PI * u), 0.006, gold, 0.6);
      } else if (tile === 21) {
        const e = 0.05 + 0.12 * v;
        seam(dist - e, 0.012, gold, 0.65);
        if (B) {
          four(0.52, 0.51, 0.18, 0.102, 0.95);
          four(0.52, 0.684, 0.084, 0.035, 0.77);
        }
      } else if (tile === 9) seam(v - 0.9, 0.011, gold, 0.66);
      break;
    }
    case 11: {
      const h = 1 - cos(u * 2 * PI);
      c = rgb([49, 39, 61], [69, 55, 78], 0.48 + 0.38 * sin(v * 5));
      glaze(
        [28, 18, 45],
        0.65 * (1 - smooth(0.086, 0.199, v)) +
          0.33 * bell(v - 0.455, 0.047) * h * 0.5,
      );
      glaze(
        [105, 84, 116],
        0.26 * bell(dist - 0.054, 0.053) * bell(v - 0.26, 0.16) +
          0.11 * bell(dist - 0.055, 0.076) * bell(v - 0.66, 0.14),
      );
      glaze([121, 101, 134], 0.12 * bell(v - 0.426, 0.022) * bell(dist, 0.14));
      break;
    }
    case 12:
    case 20:
    case 26:
    case 29: {
      c = rgb(
        [37, 29, 60],
        [60, 47, 81],
        0.5 + 0.33 * cos(4 * PI * u) + 0.17 * cos(v * 10),
      );
      glaze([113, 94, 148], 0.23 * bell(dist - 0.069, 0.037));
      if (tile === 20) {
        // Back gusset & counter. UV seam is on the front of each boot.
        const r = 0.215 - 0.178 * smooth(0, 0.53, v);
        seam(abs(x) - r, 0.007, gold, 0.32);
        seam(abs(x) - 0.035 - 0.125 * abs(v - 0.55), 0.004, gold, 0.15);
        four(0.5, 0.555, 0.052, 0.127, 0.31);
        four(0.5, 0.073, 0.038, 0.086, 0.39);
        seam(v - 0.81 - 0.055 * cos(4 * PI * u), 0.012, gold, 0.32);
        seam(v - 0.039, 0.012, gold, 0.82);
        if (B) for (const U of [0.273, 0.727]) four(U, 0.143, 0.027, 0.059);
      } else if (tile === 26) {
        c = rgb([47, 34, 58], gold, strip(dist - 0.142, 0.071, aa));
      } else if (tile === 29) {
        glaze(
          [23, 16, 43],
          0.77 * bell(v, 0.23) + 0.26 * bell(v - 0.435, 0.036),
        );
        seam(v - 0.403, 0.005, gold, 0.45);
      }
      break;
    }
    case 5:
    case 13: {
      c = rgb([35, 35, 81], [91, 106, 180], v ** 1.12);
      glaze(
        [126, 137, 205],
        0.21 * bell(v - 0.83, 0.13) +
          0.12 * bell(u - 0.135, 0.048) +
          0.13 * bell(u - 0.71, 0.1),
      );
      glaze(
        [26, 20, 57],
        0.34 * bell(v, 0.22) +
          0.21 * bell(u - 0.302, 0.076) +
          0.15 * bell(u - 0.925, 0.059),
      );
      if (tile === 5) {
        seam(0.924 - v, 0.008, gold, 0.98);
        seam(dist - 0.041, 0.007, gold, 0.67);
        four(0.116, 0.768, 0.085, 0.113);
      } else {
        // The front return, side and rear curve are one continuous cut.
        const hem = min(dist - 0.049, 0.925 - v);
        glaze([242, 232, 230], 1 - smooth(-aa, +aa, hem));
        seam(hem, 0.005, gold);
        seam(hem + 0.034, 0.004, rose, 0.84);

        const panel = 0.242 + 0.01 * sin(PI * v);
        if (hem > 0.004) {
          seam(u - panel, 0.0035, gold, 0.67);
          seam(u - 0.57, 0.0035, gold, 0.62);
          if (B) {
            seam(u - 0.096 - 0.083 * v, 0.0043, gold, 0.13);
            seam(u - 0.437 - 0.515 * v, 0.0058, gold, 0.13);
            seam(u - 0.904 + 0.411 * v, 0.0052, pale, 0.12);
            if (u > 0.6)
              seam(v - 0.858 + 0.57 * abs(u - 0.779), 0.0039, pale, 0.15);
          }
        }
        if (B) for (const [U, V, w, h] of motifs) four(U, V, w, h, 0.7);
      }
      break;
    }
    case 15: {
      c = rgb(
        [213, 148, 90],
        [255, 219, 162],
        0.4 + 0.31 * cos(2 * PI * u) + 0.29 * sin(PI * v),
      );
      glaze(
        [138, 73, 53],
        0.33 * bell(v - 0.235, 0.061) +
          0.53 * bell(v - 0.99, 0.023) +
          0.24 * (0.5 + 0.5 * sin(PI * 24 * u)),
      );
      glaze([255, 235, 195], 0.37 * bell(v - 0.366, 0.089));
      break;
    }
    case 16: {
      c = rgb([41, 36, 80], [70, 66, 122], v);
      glaze([107, 100, 158], 0.23 * bell(u - 0.24, 0.22));
      glaze(
        [24, 18, 50],
        0.63 * bell(v, 0.23) +
          0.61 * bell(u - 0.009, 0.083) +
          0.59 * bell(u - 0.965, 0.087),
      );
      seam(dist, 0.04, [23, 17, 42], 0.96);
      seam(v - 0.888 - 0.007 * sin(u * PI), 0.005, gold, 0.44);
      seam(v - 0.99, 0.012, ink);
      four(0.5, 0.892, 0.117, 0.039, 0.49);
      break;
    }
    case 22:
    case 28:
    case 30:
    case 31: {
      c = rgb([30, 22, 51], [57, 44, 85], sin(PI * v) * 0.77);
      if (tile === 28) {
        seam(abs(v - 0.5) - 0.422, 0.022, gold);
        four(0.5, 0.51, 0.087, 0.21);
      } else if (tile === 31) {
        seam(v - 0.83, 0.015, gold, 0.77);
        if (B) {
          seam(abs(dist - 0.082) - 0.064 * (v + 0.035), 0.003, gold, 0.071);
          for (const s of [-1, 1])
            four(0.5 + s * 0.426, 0.39, 0.025, 0.17, 0.16);
        }
      }
      break;
    }
    default:
      return null;
  }
  return c;
}

export async function costume(g, lod, variant) {
  recut(g, variant === "B");
  const png = PNG.sync.read(g.png(0));
  const w = png.width / 8,
    h = png.height / 4;
  const B = variant === "B";
  for (let tile = 4; tile < 32; tile++) {
    // Preserve the existing throat source patch and external props' materials.
    if ([10, 18, 19].includes(tile)) continue;
    for (let row = 0; row < h; row++) {
      const y = png.height - 1 - (floor(tile / 8) * h + row);
      const v = sat(((row + 0.5) / h - 0.021) / 0.958);
      for (let col = 0; col < w; col++) {
        const u = sat(((col + 0.5) / w - 0.021) / 0.958);
        const c = dye(tile, u, v, 0.66 / w, B);
        if (!c) continue;
        const at = (y * png.width + (tile % 8) * w + col) * 4;
        for (let a = 0; a < 3; a++)
          png.data[at + a] = Math.round(sat(c[a] / 255) * 255);
      }
    }
  }
  g.setPng(0, PNG.sync.write(png));
}
