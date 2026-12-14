// Sculpt B on the retopology of C. Work in mm in the unposed head frame,
// then propagate exactly the same coordinate map to each expression.
// Source drawings 01 (with hair), 02 (cranium & profile), 04 (detail).
import { PNG } from "pngjs";
const { abs, exp, sin, cos, hypot, atan2, max, min } = Math;
const sat = (x) => min(1, max(0, x));
const smooth = (x, a, b) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const bell = (t) => exp(-t * t);
function sculpt(x, y, z) {
  const a = abs(x),
    side = Math.sign(x);
  const front = smooth(z, 18, 59),
    lower = smooth(z, -19, 41);
  // Cheeks follow the angled cut under the eyes on sheet 01; a softer
  // jaw continues below the cheek and turns into a short, rounded chin.
  let X =
    x +
    side *
      ((1.65 * bell((y + 34) / 27) - 1.9 * bell((y + 77) / 18)) *
        smooth(a, 32, 67) *
        lower +
        1.35 * bell((y + 104) / 11) * smooth(a, 0, 22) -
        0.55 * bell((y + 8) / 26) * bell((a - 39) / 19) * front);
  const eye = bell((a - 39) / 26) * bell((y + 12) / 23) * front;
  // Place the lower edge of the iris above the first inflection in the
  // cheek. Raise the outer corners slightly while softening the inner V.
  let Y =
    y +
    front *
      (-2.35 * bell((y + 11) / 31) * bell((a - 31) / 54) +
        (0.033 * (a - 39) + 0.53) * bell((a - 39) / 25) * bell((y + 12) / 14) +
        0.95 * bell((y + 78) / 14) * bell(a / 23) +
        0.28 * bell((a - 13) / 5) * bell((y + 78) / 9));
  Y += lower * 1.44 * bell((y + 115) / 13) * bell(a / 24);
  // The nose is angular in section, with a shallow bridge and a short
  // plane under the tip. Keep the mouth corners inside the cheek.
  let Z =
    z +
    front *
      (-2.55 * bell((y + 1) / 24) * bell(a / 19) +
        1.62 * bell((y + 44) / 10) * bell(a / 6) -
        3.35 * bell((y + 55) / 7) * bell(a / 12) -
        3.58 * bell((y + 69) / 12) * bell(a / 17) -
        2.02 * bell((y + 85) / 6) * bell(a / 18) +
        1.33 * bell((y + 74) / 12) * bell((a - 9) / 9) +
        2.1 * bell((y + 99) / 11) * bell(a / 25) +
        2.8 * bell((a - 47) / 18) * bell((y + 43) / 25) +
        2.1 * bell((a - 35) / 20) * bell((y + 67) / 17));
  // A gentler middle to the eyebrow arc; keep eyelid contacts smooth.
  Y += front * 0.71 * bell((a - 23) / 13) * bell((y - 2) / 9);
  Z += eye * 2.4;
  return [X, Y, Z];
}
// Re-orient the original split normals with the inverse-transpose of the
// sculpt field. This preserves authored seams, in particular around lids.
function oriented([x, y, z], q, nx, ny, nz) {
  const h = 0.012;
  const u = sculpt(x + h, y, z),
    v = sculpt(x, y + h, z),
    w = sculpt(x, y, z + h);
  for (let k = 0; k < 3; k++) {
    u[k] -= q[k];
    v[k] -= q[k];
    w[k] -= q[k];
  }
  const c = (a, b, i, j) => a[i] * b[j] - a[j] * b[i];
  const n = (i, j) =>
    nx * c(v, w, i, j) + ny * c(w, u, i, j) + nz * c(u, v, i, j);
  const X = n(1, 2),
    Y = n(2, 0),
    Z = n(0, 1),
    r = hypot(X, Y, Z) || 1;
  return [X / r, Y / r, Z / r];
}
// Each lash consists of eight separate tapered ribbons (four rows,
// sixteen points from root to tip). Open the outer fan and taper the
// longest wing, then carry the curl into the blink and smile targets.
// Discover the same strips by contiguous colour runs in the merged LOD.
function ribbons(g, m, p) {
  const pos = g.data(p.attributes.POSITION),
    count = pos.length / 3;
  const color =
    p.attributes.COLOR_0 !== undefined ? g.data(p.attributes.COLOR_0) : null;
  const ranges = [];
  if (m.name.startsWith("Lashes.")) ranges.push(0);
  if (color) {
    let start = -1;
    for (let j = 0; j <= count; j++) {
      const isLash = j < count && Math.abs(color[3 * j] - 0.05780543) < 0.0005;
      if (isLash && start < 0) start = j;
      if (!isLash && start >= 0) {
        if (j - start === 512) ranges.push(start);
        start = -1;
      }
    }
  }
  const shapes = (p.targets || []).map((t) => g.data(t.POSITION));
  for (const first of ranges)
    for (let strand = 0; strand < 8; strand++) {
      const xTip = [0.3, 1.1, 1.9, -1.5, -0.85, 0.52, -1.8, 0.2][strand];
      const yTip = [-0.8, 2.15, 3.65, 2.45, 2.5, 1.65, 2.05, 1.0][strand];
      const zTip = [0.2, 1.25, 1.9, 1.87, 2.7, 4.2, 5.3, 3.6][strand];
      const width = [0.72, 1.18, 1.64, 1.23, 1.24, 1.18, 0.72, 0.84][strand];
      for (let col = 0; col < 16; col++) {
        const t = col / 15,
          tip = t * t,
          arch = 4 * t * (1 - t);
        const base = 3 * (first + 64 * strand + col);
        const side = Math.sign(pos[base]);
        const stroke = (pts, level, offset, active) => {
          const D = (width - 1) * (0.5 + 0.5 * arch) * (level / 3 - 0.5);
          const spread = D * (pts[base + 144 + offset] - pts[base + offset]);
          const arc =
            offset === 0
              ? side * (xTip * t - 0.48 * arch)
              : offset === 1
                ? yTip * tip - 0.55 * arch
                : zTip * t + 1.15 * arch;
          return spread + arc * 0.001 * active;
        };
        for (const d of shapes) {
          const active = 1 - smooth(abs(d[base + 1]) * 1e3, 3.5, 11.0) * 0.72;
          const deltas = [];
          for (let i = 0; i < 4; i++)
            for (let j = 0; j < 3; j++)
              deltas.push(stroke(d, i, j, active - 1));
          for (let i = 0; i < 4; i++)
            for (let j = 0; j < 3; j++)
              d[base + 48 * i + j] += deltas[i * 3 + j];
        }
        const v = [];
        for (let i = 0; i < 4; i++)
          for (let j = 0; j < 3; j++) v.push(stroke(pos, i, j, 1));
        for (let i = 0; i < 4; i++)
          for (let j = 0; j < 3; j++) pos[base + 48 * i + j] += v[i * 3 + j];
      }
    }
  // A very fine mouth corner. The middle stays soft in the neutral pose.
  if (m.name === "Lip edges" || color) {
    for (let i = 0; i < pos.length; i += 3) {
      const x = abs(pos[i]) * 1000,
        y = pos[i + 1] * 1000;
      if (x > 17 || y > -73 || y < -81 || pos[i + 2] < 0.075) continue;
      if (
        color &&
        abs(color[i] - 0.23455) > 0.0005 &&
        abs(color[i] - 0.76052) > 0.0005
      )
        continue;
      pos[i + 1] += 0.00038 * bell((x - 14) / 2);
      pos[i + 2] += 0.00022 * bell((x - 14) / 4);
    }
  }
}

function remesh(g, m, p) {
  const pos = g.data(p.attributes.POSITION),
    normal = g.data(p.attributes.NORMAL);
  const coord = g.data(p.attributes.TEXCOORD_0);
  const project =
    m.name.includes("Head") &&
    g.json.materials[p.material].name === "Porcelain";
  const targets = (p.targets || []).map((t) => [
    g.data(t.POSITION),
    t.NORMAL === undefined ? null : g.data(t.NORMAL),
  ]);
  for (let k = 0; k < pos.length; k += 3) {
    const a = [pos[k] * 1000, pos[k + 1] * 1000, pos[k + 2] * 1000],
      q = sculpt(...a);
    const n = oriented(a, q, normal[k], normal[k + 1], normal[k + 2]);
    for (const [dp, dn] of targets) {
      if (
        !dp[k] &&
        !dp[k + 1] &&
        !dp[k + 2] &&
        (!dn || (!dn[k] && !dn[k + 1] && !dn[k + 2]))
      )
        continue;
      const moved = [
        a[0] + dp[k] * 1000,
        a[1] + dp[k + 1] * 1000,
        a[2] + dp[k + 2] * 1000,
      ];
      const mq = sculpt(...moved);
      const mn =
        dn &&
        oriented(
          moved,
          mq,
          normal[k] + dn[k],
          normal[k + 1] + dn[k + 1],
          normal[k + 2] + dn[k + 2],
        );
      for (let j = 0; j < 3; j++) {
        dp[k + j] = (mq[j] - q[j]) * 0.001;
        if (dn) dn[k + j] = mn[j] - n[j];
      }
    }

    // Keep a continuous jaw contour under the wide vowel. The oral
    // opening remains untouched, including the inner lining and tongue.
    if (project && q[1] < -91) {
      const open = targets[m.extras.targetNames.indexOf("Open")][0];
      const w = smooth(-q[1], 91, 108);
      open[k] *= 1 - 0.88 * w;
      open[k + 1] *= 1 - 0.16 * w;
    }
    for (let j = 0; j < 3; j++) {
      pos[k + j] = q[j] * 0.001;
      normal[k + j] = n[j];
    }
    // Reproject the skin onto a fresh UV field. The shader excludes
    // the nape; ear UVs and face controls keep their existing layout.
    if (project) {
      coord[(2 * k) / 3] = 0.5 + q[0] / 192;
      coord[(2 * k) / 3 + 1] = 0.5 - q[1] / 246;
    }
  }
}
// Procedural pigment in sRGB. Paint over a clean sheet, with neither
// textures from a third party nor projected concept art.
// The fourth channel of the otherwise opaque skin texture stores a shadow
// matte. Rasterize the static fringe in a light frame, then project the
// visible skin surface into it. Blurring the result in UV space removes
// single-pixel steps, with no extra draw, sampler or runtime ray casts.
function contactMask(g, n) {
  const headY = 1699.897;
  const px = (x) => n * (0.5 + x / 192),
    py = (y) => n * (0.5 - y / 246);
  const u = (x, z) => px(x + 0.05 * z),
    v = (y, z) => py(y - 0.245 * z);
  const surface = new Float32Array(n * n),
    hair = new Float32Array(n * n);
  function raster(p, face) {
    const P = g.data(p.attributes.POSITION),
      I = g.data(p.indices),
      uv = g.data(p.attributes.TEXCOORD_0);
    const V = new Float32Array(P.length);
    for (let k = 0; k < P.length; k += 3) {
      const x = P[k] * 1e3,
        y = P[k + 1] * 1e3 - (face ? 0 : headY),
        z = P[k + 2] * 1e3;
      V[k] = face ? px(x) : u(x, z);
      V[k + 1] = face ? py(y) : v(y, z);
      V[k + 2] = z;
    }
    const depth = face ? surface : hair;
    for (let j = 0; j < I.length; j += 3) {
      const a = I[j] * 3,
        b = I[j + 1] * 3,
        c = I[j + 2] * 3;
      if (!face) {
        const t = I[j] * 2;
        const tile =
          Math.floor(8 * uv[t]) + 8 * Math.floor(4 * (1 - uv[t + 1]));
        if (tile > 3 || max(V[a + 2], V[b + 2], V[c + 2]) <= 20) continue;
      }
      const ax = V[a],
        ay = V[a + 1],
        bx = V[b],
        by = V[b + 1],
        cx = V[c],
        cy = V[c + 1];
      const x0 = max(0, Math.floor(min(ax, bx, cx))),
        x1 = min(n - 1, Math.ceil(max(ax, bx, cx)));
      const y0 = max(0, Math.floor(min(ay, by, cy))),
        y1 = min(n - 1, Math.ceil(max(ay, by, cy)));
      const det = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      if (abs(det) < 0.00001) continue;
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const dx = x + 0.5 - ax,
            dy = y + 0.5 - ay;
          const s = (dx * (cy - ay) - dy * (cx - ax)) / det,
            t = (dy * (bx - ax) - dx * (by - ay)) / det;
          if (s >= 0 && t >= 0 && s + t <= 1) {
            const z = V[a + 2] * (1 - s - t) + V[b + 2] * s + V[c + 2] * t;
            depth[y * n + x] = max(depth[y * n + x], z);
          }
        }
    }
  }
  for (const m of g.json.meshes)
    for (const p of m.primitives) {
      if (m.name.startsWith("Hair_")) raster(p, false);
      if (
        m.name.includes("Head") &&
        g.json.materials[p.material].name === "Porcelain"
      )
        raster(p, true);
    }
  let matte = new Float32Array(n * n),
    temp = new Float32Array(n * n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const z = surface[j * n + i],
        x = ((i + 0.5) / n - 0.5) * 192,
        y = (0.5 - (j + 0.5) / n) * 246;
      if (y < -84 || z < 17) continue;
      const ix = Math.floor(u(x, z)),
        iy = Math.floor(v(y, z));
      if (ix < 0 || iy < 0 || ix >= n || iy >= n) continue;
      const delta = hair[iy * n + ix] - z;
      matte[j * n + i] =
        smooth(delta, 0.25, 2.8) * smooth(delta, 64, 28) * smooth(y, -84, -62);
    }
  for (const stride of [1, n, 1, n]) {
    for (let j = 2; j < n - 2; j++)
      for (let i = 2; i < n - 2; i++) {
        let s = j * n + i;
        temp[s] =
          (matte[s - 2 * stride] +
            4 * matte[s - stride] +
            6 * matte[s] +
            4 * matte[s + stride] +
            matte[s + 2 * stride]) /
          16;
      }
    [matte, temp] = [temp, matte];
  }
  return matte;
}

function paint(size, fn, mask) {
  const png = new PNG({ width: size, height: size });
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const rgb = fn((i + 0.5) / size, (j + 0.5) / size);
      const k = 4 * (j * size + i);
      for (let c = 0; c < 3; c++)
        png.data[k + c] = max(0, min(255, Math.round(rgb[c])));
      png.data[k + 3] = mask ? 255 - Math.round(176 * mask[j * size + i]) : 255;
    }
  return PNG.sync.write(png, { colorType: mask ? 6 : 2 });
}
function tint(c, b, t) {
  const a = sat(t);
  for (let i = 0; i < 3; i++) c[i] += (b[i] - c[i]) * a;
}
function irisPigment(u, v) {
  const x = u * 2 - 1,
    y = v * 2 - 1,
    r = hypot(x, y),
    a = atan2(y, x);
  let c = [23, 30, 59];
  tint(c, [29, 60, 101], smooth(y, -0.95, -0.43));
  tint(c, [47, 112, 152], smooth(y, -0.49, 0.08));
  tint(c, [63, 200, 227], smooth(y, -0.17, 0.3));
  tint(c, [144, 246, 252], smooth(y, 0.3, 0.68));
  // Fine spokes of unequal length, two dark limbal rings.
  const fan =
    sin(63 * a + sin(21 * a)) + 0.6 * sin(115 * a) + 0.49 * sin(41 * a + 0.13);
  tint(c, [11, 37, 83], (0.1 + 0.1 * fan) * bell((r - 0.63) / 0.19));
  tint(c, [26, 58, 100], (0.24 + 0.1 * fan) * bell((r - 0.58) / 0.026));
  tint(c, [221, 255, 255], (0.18 + 0.13 * fan) * bell((r - 0.69) / 0.13));
  tint(c, [21, 31, 62], smooth(r, 0.81, 1.03) * 0.91);
  tint(c, [255, 254, 224], bell((y - 0.727) / 0.178) * bell(x / 0.222) * 0.96);
  for (const [th, size] of [
    [0.56, 0.19],
    [0.95, 0.125],
    [1.13, 0.17],
    [1.6, 0.23],
    [1.94, 0.155],
    [2.33, 0.15],
    [2.56, 0.1],
  ]) {
    const d = abs(a - th);
    tint(c, [254, 255, 239], bell(d / 0.029) * bell((r - 0.753) / size) * 0.97);
  }
  // Translucent inner ellipse, a four-point light, smaller satellite.
  const pupil = hypot(x / 0.311, (y + 0.012) / 0.452);
  tint(c, [23, 36, 73], smooth(pupil, 1.1, 0.96));
  tint(c, [66, 118, 157], bell((pupil - 0.73) / 0.29) * smooth(y, -0.13, 0.38));
  const star = (x, y, w, h) =>
    smooth(Math.sqrt(abs(x / w)) + Math.sqrt(abs(y / h)), 1.12, 0.91);
  tint(c, [120, 241, 255], star(x, y, 0.25, 0.358));
  tint(c, [242, 255, 255], star(x, y, 0.17, 0.237));
  tint(c, [227, 255, 255], star(x - 0.57, y + 0.155, 0.166, 0.202));
  tint(
    c,
    [255, 255, 255],
    smooth(hypot((x + 0.39) / 0.139, (y + 0.25) / 0.132), 1.07, 0.91),
  );
  return c;
}
function complexion(u, v) {
  const x = (u - 0.5) * 192,
    y = (0.5 - v) * 246,
    a = abs(x);
  const c = [255, 236, 223];
  tint(c, [255, 225, 214], 0.9 * bell((y + 27) / 36) * smooth(a, 7, 76));
  tint(c, [252, 178, 178], 0.225 * bell((a - 42) / 19) * bell((y + 34) / 7));
  tint(
    c,
    [242, 188, 179],
    0.51 * bell((a - 36) / 19) * bell((y + 2 - 0.15 * (a - 34)) / 4.7),
  );
  tint(c, [246, 193, 175], 0.25 * bell(x / 7) * bell((y + 53) / 6));
  tint(c, [236, 175, 169], 0.27 * bell(x / 15) * bell((y + 77) / 3.3));
  tint(c, [211, 133, 114], 0.29 * bell(x / 5.8) * bell((y + 83.3) / 1.02));
  tint(
    c,
    [255, 255, 248],
    0.75 * bell((x + 1) / 3.7) * bell((y + 79.9) / 0.76),
  );
  return c;
}
function whites(u, v) {
  const c = [255, 252, 248];
  tint(c, [203, 188, 211], smooth(v, 0.54, 0.39) * 0.84);
  tint(c, [250, 208, 203], smooth(abs(u - 0.5), 0.26, 0.5) * 0.6);
  return c;
}
const swatches = new Map();
export async function faceB(g, lod) {
  for (const m of g.json.meshes)
    for (const p of m.primitives) {
      if (p.attributes.JOINTS_0 !== undefined) continue;
      ribbons(g, m, p);
      remesh(g, m, p);
    }
  for (const [i, size, fn, name] of [
    [1, 512, irisPigment, "B • Star lagoon"],
    [2, 256, whites, "B • Sclera"],
    [4, 1024, complexion, "B • Apricot"],
  ]) {
    if (i === 4 || !swatches.has(i))
      swatches.set(i, paint(size, fn, i === 4 ? contactMask(g, size) : null));
    g.setPng(i, swatches.get(i));
    g.json.images[i].name = name;
  }
  for (const n of g.json.nodes)
    if (n.extras?.source === "Serena-C")
      n.extras = { ...n.extras, source: "Serena-B · C retopology" };
}
