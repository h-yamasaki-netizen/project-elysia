import * as T from "three";
import { V, pi, time } from "../../src/render";
const { sin, cos, abs } = Math;
const gold = 0xffc467,
  satin = 0x163a92,
  cream = 0xfff6dd,
  navy = 0x111438,
  sky = 0x5cedff;
function patch(
  parent: T.Object3D,
  cols: number,
  rows: number,
  fn: (u: number, v: number) => number[],
  lit = true,
) {
  const p: number[] = [],
    idx: number[] = [],
    colors: number[] = [];
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) {
      const [x, y, z, color] = fn(i / cols, j / rows);
      p.push(x, y, z);
      colors.push(...new T.Color(color).toArray());
      const b = p.length / 3 - 1;
      if (i && j)
        idx.push(b - cols - 2, b - 1, b, b - cols - 2, b, b - cols - 1);
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mat = { side: T.DoubleSide, vertexColors: true };
  const m = new T.Mesh(
    g,
    lit ? new T.MeshLambertMaterial(mat) : new T.MeshBasicMaterial(mat),
  );
  parent.add(m);
  m.castShadow = lit;
  return m;
}
function filigree(g: T.Object3D, x: number, y: number, z: number, r: number) {
  patch(
    g,
    8,
    5,
    (u, v) => {
      const a = u * 2 * pi,
        b = r * (0.06 + v) * (Math.round(8 * u) % 2 ? 0.29 : 1);
      return [
        x + b * cos(a),
        y + b * 1.37 * sin(a),
        z + r * (1 - v) * 0.48,
        v < 0.4 ? sky : v < 0.6 ? navy : gold,
      ];
    },
    false,
  );
}
export function costume(bone: (n: string) => T.Object3D) {
  const hips = bone("hips"),
    head = bone("head");
  const panels: T.Group[] = [],
    blades: T.Group[] = [];
  for (let j = 0; j < 2; j++)
    patch(hips, 144, 36, (u, v) => {
      const a = u * 2 * pi,
        f = cos(12 * a),
        r = 0.155 + v * (0.134 + 0.014 * f) - j * 0.018;
      const h =
        0.115 - v * (0.385 + 0.017 * f + 0.036 * j) - 0.012 * cos(a * 6) * v;
      const trim =
        v > 0.93 || abs(v - 0.83) < 0.014 || abs(v - 0.72 - 0.058 * f) < 0.014;
      return [
        r * sin(a),
        h,
        r * 0.88 * cos(a),
        j ? cream : trim ? gold : v < 0.13 ? navy : f > 0.2 ? satin : navy,
      ];
    });
  for (const s of [-1, 1]) {
    const scarf = new T.Group();
    hips.add(scarf);
    scarf.position.set(0, 0.123, -0.158);
    patch(scarf, 18, 22, (u, v) => {
      const b = u * 2 - 1;
      return [
        s * (0.03 + v * 0.177),
        v * (0.093 + b * 0.089),
        -0.039 * sin(pi * v) - 0.02 * cos(b * pi),
        abs(b) > 0.77 || v > 0.91 ? gold : abs(b) < 0.11 ? sky : navy,
      ];
    });
    filigree(scarf, 0, 0, -0.056, 0.057);
    scarf.rotation.y = pi;
    const t = new T.Group();
    panels.push(t);
    hips.add(t);
    t.position.set(s * 0.114, 0.092, -0.108);
    patch(t, 24, 48, (u, v) => {
      const b = u * 2 - 1,
        w = (0.07 + 0.066 * sin(pi * v)) * (1 - 0.6 * v ** 4);
      return [
        s * (v * 0.175 + b * w + 0.032 * sin(v * 6)),
        -v * (0.827 - 0.22 * abs(b)),
        -0.19 * v - 0.056 * sin(pi * v) + 0.05 * b * b,
        abs(b) > 0.86 || abs(v - 0.89) < 0.025
          ? gold
          : abs(b) > 0.69
            ? cream
            : abs(b) < 0.06
              ? sky
              : satin,
      ];
    });
    // Crescent hair clips, layered enamel feathers and chains
    const pin = new T.Group();
    head.add(pin);
    pin.position.set(s * 0.083, 0.098, 0.035);
    pin.rotation.y = s * 0.76;
    for (let i = 0; i < 3; i++)
      patch(pin, 8, 16, (u, v) => {
        const b = u * 2 - 1;
        return [
          s * ((0.125 - 0.012 * i) * v + b * 0.027 * sin(v * pi)),
          v * (0.114 - i * 0.066) + sin(pi * v) * 0.033,
          0.014 * i + 0.03 * v,
          abs(b) > 0.7 ? gold : i === 1 ? cream : satin,
        ];
      });
    filigree(pin, 0, 0, 0.023, 0.025);
    patch(pin, 4, 14, (u, v) => [
      (u - 0.5) * 0.007,
      -v * 0.105,
      0.021 + v * 0.017,
      gold,
    ]);
    filigree(pin, 0, -0.106, 0.039, 0.014);
    patch(t, 12, 28, (u, v) => [
      s * (0.003 + v * 0.31 + 0.02 * sin(v * 7) + (u - 0.5) * 0.055),
      -0.61 * v + 0.045 * abs(u - 0.5),
      -0.063 - v * 0.24,
      u < 0.1 || u > 0.9 ? gold : sky,
    ]);
    const hand = bone(s > 0 ? "leftHand" : "rightHand"),
      blade = new T.Group();
    hand.add(blade);
    blade.position.set(s * 0.075, -0.018, 0);
    blades.push(blade);
    // Blade axis is local +Y, with a curved fuller, raised spine and two quillons
    patch(
      blade,
      12,
      42,
      (u, v) => {
        const a = u * 2 * pi,
          w =
            (0.036 + 0.022 * Math.exp(-((v - 0.16) ** 2) * 100)) * (1 - v ** 5);
        return [
          w * cos(a) + s * 0.062 * v * v,
          0.092 + 0.88 * v,
          0.011 * sin(a),
          abs(cos(a)) > 0.86 ? cream : abs(cos(a)) < 0.3 ? sky : 0x226fd6,
        ];
      },
      false,
    );
    patch(blade, 10, 18, (u, v) => [
      0.015 * cos(2 * pi * u),
      v * 0.251 - 0.144,
      0.015 * sin(2 * pi * u),
      v < 0.12 || v > 0.87 ? gold : navy,
    ]);
    for (const d of [-1, 1])
      patch(blade, 8, 18, (u, v) => [
        d * v * 0.131,
        0.093 + 0.08 * v * v + (u - 0.5) * (0.066 - 0.055 * v),
        0.02 * sin(pi * u),
        u < 0.23 || u > 0.77 ? gold : navy,
      ]);
    for (const d of [-1, 1]) {
      const face = new T.Group();
      face.rotation.y = d === 1 ? 0 : pi;
      blade.add(face);
      filigree(face, 0, 0.126, 0.022, 0.054);
    }
  }
  return {
    blades,
    update(speed: number, a: number, flare: number) {
      for (const [i, t] of panels.entries()) {
        t.rotation.x =
          0.11 +
          0.6 * Math.min(1, speed / 6) +
          0.12 * sin(time.value * 3 + i) +
          0.3 * sin(a * pi);
        t.rotation.z = 0.09 * sin(time.value * 4 + i);
        const s = i ? 1 : -1,
          b = blades[i],
          f = sin(a * pi);
        const edge = b.children[0] as T.Mesh<
          T.BufferGeometry,
          T.MeshBasicMaterial
        >;
        edge.material.color.setRGB(1 + flare * 4, 1 + flare * 1.8, 1 + flare);
        b.rotation.set(
          -0.53 + f * 1.21 + flare * 0.45,
          0,
          s * (-0.61 + f * 0.5),
          "ZXY",
        );
      }
    },
  };
}
