import { PNG } from "pngjs";
import { Vector3 } from "three";
const clamp = (x) => Math.min(1, Math.max(0, x));
function ramp(a, b, x) {
  let t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
const { sin, cos, abs, PI } = Math;

// Paint along the flow of the four classes of tapered locks on sheet 03.
// The rest of the costume atlas has already been finished in costume.mjs.
function paint(g, B) {
  const img = PNG.sync.read(g.png(0)),
    w = img.width / 8,
    h = img.height / 4;
  const palette = [
    [202, 188, 231],
    [157, 134, 193],
    [223, 214, 248],
    [185, 167, 218],
  ];
  const outlines = [70, 49, 107];
  for (let tile = 0; tile < 4; tile++) {
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const u = clamp(((i + 0.5) / w - 0.021) / 0.958),
          v = clamp(((j + 0.5) / h - 0.021) / 0.958);
        const x = u + 0.027 * sin(v * 5.2 + tile) * sin(PI * u);
        const z = 0.5 + 0.5 * sin(x * 5 + v * 4 + tile);
        const hair = palette[tile].slice();
        const tint = (c, a) => {
          for (let k = 0; k < 3; k++) hair[k] += (c[k] - hair[k]) * clamp(a);
        };
        const verge = Math.min(u, 1 - u);
        // A wide folded plane, paired broken streaks, tapered brush ends.
        const s = (tile % 2 ? 1 - x : x) + 0.08 * cos(v * 5 + tile);
        tint(
          [136, 111, 178],
          0.21 * (1 - ramp(0.14, 0.17, s)) +
            0.18 * ramp(0.81, 0.83, s) +
            0.13 * (1 - z),
        );
        tint(
          [246, 238, 255],
          0.18 * ramp(0.11, 0.51, s) * (1 - ramp(0.55, 0.78, s)),
        );
        const th = 0.014 + 0.004 * sin(v * 7 + tile);
        tint([109, 87, 158], 0.22 * (1 - ramp(0, 0.108, verge)));
        const taper = sin(PI * v);
        for (const [center, length, px, delta, r] of [
          [0.28, 0.29, 0.308, 0.112, 0.01],
          [0.6, 0.29, 0.735, -0.1, 0.009],
          [0.83, 0.16, 0.36, -0.071, 0.013],
        ]) {
          const step = (v - center) / length;
          if (abs(step) > 1) continue;
          const a = 1 - step * step,
            b =
              x -
              (px +
                0.04 * sin(tile * 1.8 + px * 6) +
                step * delta +
                0.041 * step * step);
          tint(
            [101, 77, 143],
            a * 0.42 * (1 - ramp(r * a * 0.28, r * a + 0.004, abs(b))),
          );
          tint(
            [255, 253, 255],
            a * 0.46 * (1 - ramp(0.002, 0.019 * a + 0.005, abs(b - r * 1.65))),
          );
        }
        const crescent = s - 0.46 + 0.13 * sin(6 * v + tile);
        const flash =
          (1 - ramp(0.0, 0.145, abs(crescent))) *
          ramp(0.37, 0.61, v) *
          (1 - ramp(0.68, 0.87, v));
        tint([252, 247, 255], flash * 0.43);
        const tooth = (0.6 * sin(80 * x + tile) + 0.4 * cos(50 * x)) * 0.012;
        const broken =
          1 -
          ramp(
            0.002,
            0.026 + tooth,
            abs(v - 0.44 + 0.09 * x + 0.021 * sin(9 * x)),
          );
        tint([255, 251, 255], broken * 0.24 * taper);
        const fiber =
          (0.011 * sin(x * 26 + tile) +
            0.009 * sin(x * 70 + tile * 3) +
            0.006 * sin(x * 115 + tile)) *
          taper;
        tint(
          outlines,
          (1 - ramp(th * 0.37, th * 1.65, verge)) * (B ? 0.85 : 0.8),
        );
        const q = 4 * ((img.height - j - 1) * img.width + tile * w + i);
        for (let k = 0; k < 3; k++)
          img.data[q + k] = Math.round(
            Math.min(255, Math.max(0, hair[k] * (1 + fiber))),
          );
      }
  }
  g.setPng(0, PNG.sync.write(img));
}

// Bake visibility to the skinned geometry, rather than a screen-space pass.
// Sample the crown and all of the hair together. This distinguishes interior
// shadow shapes from light-catching ribbon edges even as the camera orbits.
function bake(g) {
  const groups = [],
    xyz = [],
    indices = [];
  for (const m of g.json.meshes.filter((m) => m.name.startsWith("Hair_"))) {
    for (const p of m.primitives) {
      const at = xyz.length / 3,
        pos = g.data(p.attributes.POSITION),
        idx = g.data(p.indices);
      for (const x of pos) xyz.push(x);
      for (const i of idx) indices.push(at + i);
      groups.push({ at, p, count: pos.length / 3 });
    }
  }
  const count = xyz.length / 3,
    projected = new Float32Array(xyz.length),
    score = new Float32Array(count);
  const side = 432,
    buffer = new Float32Array(side * side);
  const directions = 16;
  for (let i = 0; i < directions; i++) {
    const u = (i + 0.5) / directions,
      y = u * 1.55 - 0.56,
      theta = (i + 1) * 2.399963;
    const z = new Vector3(
      cos(theta) * Math.sqrt(1 - y * y),
      y,
      sin(theta) * Math.sqrt(1 - y * y),
    );
    const x = new Vector3(0, 1, 0).cross(z).normalize(),
      b = z.clone().cross(x),
      a = new Vector3();
    buffer.fill(-10);
    for (let k = 0; k < xyz.length; k += 3) {
      a.fromArray(xyz, k);
      a.y -= 1.46;
      a.z += 0.08;
      projected[k] = ((a.dot(x) + 0.52) * side) / 1.04;
      projected[k + 1] = ((a.dot(b) + 0.52) * side) / 1.04;
      projected[k + 2] = a.dot(z);
    }
    for (let f = 0; f < indices.length; f += 3) {
      const ia = 3 * indices[f],
        ib = 3 * indices[f + 1],
        ic = 3 * indices[f + 2];
      const ax = projected[ia],
        ay = projected[ia + 1],
        az = projected[ia + 2];
      const bx = projected[ib] - ax,
        by = projected[ib + 1] - ay,
        bz = projected[ib + 2] - az;
      const cx = projected[ic] - ax,
        cy = projected[ic + 1] - ay,
        cz = projected[ic + 2] - az;
      const det = bx * cy - cx * by;
      if (abs(det) < 0.01) continue;
      const right = Math.min(side - 1, Math.floor(ax + Math.max(0, bx, cx))),
        bottom = Math.min(side - 1, Math.floor(ay + Math.max(0, by, cy)));
      const start = Math.max(0, Math.ceil(ax + Math.min(0, bx, cx)));
      for (
        let row = Math.max(0, Math.ceil(ay + Math.min(0, by, cy)));
        row <= bottom;
        row++
      )
        for (let col = start; col <= right; col++) {
          let l = ((col - ax) * cy - (row - ay) * cx) / det,
            r = ((row - ay) * bx - (col - ax) * by) / det;
          if (l < 0 || r < 0 || l + r > 1) continue;
          const key = row * side + col;
          buffer[key] = Math.max(buffer[key], az + l * bz + r * cz);
        }
    }
    for (let k = 0; k < count; k++) {
      const d = 3 * k,
        q = Math.round(projected[d + 1]) * side + Math.round(projected[d]);
      const diff = buffer[q] - projected[d + 2];
      if (diff > 0.003) score[k] += ramp(0.003, 0.036, diff) / directions;
    }
  }
  const adj = Array.from({ length: count }, () => new Set());
  for (let i = 0; i < indices.length; i += 3)
    for (let j = 0; j < 3; j++) {
      const a = indices[i + j],
        b = indices[i + ((j + 1) % 3)];
      adj[a].add(b);
      adj[b].add(a);
    }
  for (let j = 0; j < 2; j++) {
    const prev = score.slice();
    for (let k = 0; k < count; k++) {
      let v = 0;
      for (let n of adj[k]) v += prev[n];
      if (adj[k].size) score[k] = 0.46 * prev[k] + (0.54 * v) / adj[k].size;
    }
  }
  const visited = new Set();
  for (const { at, p, count: len } of groups) {
    const attrib = new Uint8Array(len * 4);
    for (let i = 0; i < len; i++) {
      const k = i + at;
      if (visited.has(k)) continue;
      let queue = [k];
      visited.add(k);
      for (const v of queue)
        for (const n of adj[v])
          if (!visited.has(n)) {
            queue.push(n);
            visited.add(n);
          }
      const seed = Math.floor(
        127 +
          126 *
            cos(xyz[k * 3] * 47 + xyz[k * 3 + 2] * 33 + xyz[k * 3 + 1] * 199),
      );
      for (const pt of queue) {
        const q = (pt - at) * 4;
        attrib[q] = Math.round(255 * clamp(score[pt]));
        attrib[q + 1] = seed;
        attrib[q + 2] = 0;
        attrib[q + 3] = 255;
      }
    }
    p.attributes._SILK = g.add(attrib, "VEC4", true);
  }
}
export function silk(g, lod, variant) {
  paint(g, variant === "B");
  bake(g);
}
